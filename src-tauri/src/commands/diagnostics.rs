//! One-click diagnostics bundle with logs, versions and redacted state.

use crate::common::{get_game_dir, layout_server, server_game_dir, server_state_dir, shared_java_dir, shared_runtimes_dir};
use serde_json::{json, Value};
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::Path;

const LOG_TAIL_BYTES: u64 = 2 * 1024 * 1024;

fn is_ticket_char(ch: char) -> bool {
  ch.is_ascii_lowercase() || ('2'..='7').contains(&ch)
}

fn redact_tickets(text: &str) -> String {
  let chars: Vec<char> = text.chars().collect();
  let mut out = String::with_capacity(text.len());
  let mut index = 0;

  while index < chars.len() {
    if is_ticket_char(chars[index]) {
      let start = index;
      while index < chars.len() && is_ticket_char(chars[index]) {
        index += 1;
      }

      if index - start == 52 && chars.get(index).is_none_or(|next| !next.is_ascii_alphanumeric()) {
        out.push_str("[redacted-ticket]");
      } else {
        out.extend(&chars[start..index]);
      }
    } else {
      out.push(chars[index]);
      index += 1;
    }
  }

  out
}

const SENSITIVE_MARKERS: &[&str] = &[
  "bearer ",
  "accesstoken=",
  "clienttoken=",
  "token=",
  "password=",
  "secret=",
  "signature=",
  "x-amz-signature=",
  "x-amz-credential=",
  "x-amz-security-token=",
  "\"token\":",
  "\"accesstoken\":",
  "\"clienttoken\":",
  "\"password\":",
  "\"signature\":",
];

fn redact_markers(line: &str) -> String {
  let lower = line.to_ascii_lowercase();
  let mut result = String::with_capacity(line.len());
  let mut cursor = 0;

  while cursor < line.len() {
    let next = SENSITIVE_MARKERS
      .iter()
      .filter_map(|marker| lower[cursor..].find(marker).map(|offset| (cursor + offset, marker.len())))
      .min_by_key(|(offset, _)| *offset);

    let Some((offset, marker_len)) = next else {
      result.push_str(&line[cursor..]);
      break;
    };

    let value_start = offset + marker_len;
    result.push_str(&line[cursor..value_start]);

    if value_start >= line.len() {
      break;
    }

    // Keep JSON quoting balanced: skip whitespace and an opening quote, then
    // replace the value up to the next delimiter.
    let rest = &line[value_start..];
    let leading_len = rest
      .chars()
      .take_while(|ch| *ch == ' ' || *ch == '"')
      .map(char::len_utf8)
      .sum::<usize>();
    result.push_str(&rest[..leading_len]);

    let after = &rest[leading_len..];
    let value_len = after
      .char_indices()
      .find(|(_, ch)| ch.is_whitespace() || matches!(ch, '"' | ',' | '&' | ';' | ')' | ']' | '}'))
      .map(|(idx, _)| idx)
      .unwrap_or(after.len());

    if value_len > 0 {
      result.push_str("***");
    }

    cursor = value_start + leading_len + value_len;
  }

  result
}

/// Removes ticket hosts, bearer tokens, presigned signatures and home paths.
pub(crate) fn redact(text: &str) -> String {
  let mut redacted = redact_tickets(text);
  redacted = redacted.lines().map(redact_markers).collect::<Vec<_>>().join("\n");

  if let Some(home) = directories::BaseDirs::new().map(|base| base.home_dir().to_string_lossy().to_string()) {
    if !home.is_empty() {
      for variant in [home.clone(), home.replace('\\', "/"), home.replace('/', "\\")] {
        if !variant.is_empty() {
          redacted = redacted.replace(&variant, "~");
        }
      }
    }
  }

  redacted
}

fn read_tail_redacted(path: &Path) -> Option<String> {
  if !path.is_file() {
    return None;
  }

  let mut file = fs::File::open(path).ok()?;
  let len = file.metadata().ok()?.len();
  let truncated = len > LOG_TAIL_BYTES;

  if truncated {
    let _ = file.seek(SeekFrom::Start(len - LOG_TAIL_BYTES));
  }

  let mut bytes = Vec::new();
  file.read_to_end(&mut bytes).ok()?;
  let text = String::from_utf8_lossy(&bytes);
  let text = if truncated {
    let start = text.find('\n').map(|idx| idx + 1).unwrap_or(0);
    format!("[truncated, showing last {} bytes]\n{}", LOG_TAIL_BYTES, &text[start..])
  } else {
    text.to_string()
  };

  Some(redact(&text))
}

fn read_json_value(path: &Path) -> Option<Value> {
  let raw = fs::read_to_string(path).ok()?;
  serde_json::from_str(&raw).ok()
}

fn list_dirs(path: &Path) -> Vec<String> {
  let mut names: Vec<String> = fs::read_dir(path)
    .into_iter()
    .flatten()
    .flatten()
    .filter(|entry| entry.path().is_dir())
    .map(|entry| entry.file_name().to_string_lossy().to_string())
    .collect();
  names.sort();
  names
}

fn list_files(path: &Path, limit: usize) -> Vec<String> {
  let mut files = Vec::new();

  for entry in walkdir::WalkDir::new(path).into_iter().filter_map(Result::ok) {
    if !entry.file_type().is_file() {
      continue;
    }

    if let Ok(relative) = entry.path().strip_prefix(path) {
      files.push(relative.to_string_lossy().replace('\\', "/"));
    }
    if files.len() >= limit {
      files.push("[truncated]".to_string());
      break;
    }
  }

  files.sort();
  files
}

fn json_pretty(value: &Value) -> String {
  serde_json::to_string_pretty(value).unwrap_or_else(|_| "{}".to_string())
}

fn add_entry(
  zip: &mut zip::ZipWriter<fs::File>,
  name: &str,
  data: &[u8],
) -> Result<(), String> {
  zip
    .start_file(
      name,
      zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated),
    )
    .map_err(|e| e.to_string())?;
  zip.write_all(data).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn diagnostics_export(server: Option<String>) -> Result<String, String> {
  let game_dir = get_game_dir();
  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value));
  let server_key = layout_server(server.as_deref()).to_string();
  let server_game = server_game_dir(&game_dir, &server_key);
  let server_state = server_state_dir(&game_dir, &server_key);

  let mut memory = sysinfo::System::new();
  memory.refresh_memory();

  let java = crate::common::resolve_java();
  let java_ver = crate::common::java_major(Path::new(&java));

  let mut state_pack_meta = serde_json::Map::new();
  if let Ok(entries) = fs::read_dir(&server_state) {
    for entry in entries.flatten() {
      let name = entry.file_name().to_string_lossy().to_string();
      if name.starts_with("pack.meta") && name.ends_with(".json") {
        if let Some(value) = read_json_value(&entry.path()) {
          state_pack_meta.insert(name, value);
        }
      }
    }
  }

  let info = json!({
    "launcherVersion": crate::common::version(),
    "locale": crate::common::locale_setting(),
    "os": std::env::consts::OS,
    "arch": std::env::consts::ARCH,
    "gameDir": redact(&game_dir.display().to_string()),
    "layout": read_json_value(&game_dir.join("state").join("layout.json")),
    "java": {
      "path": redact(&java),
      "major": java_ver,
      "managed": list_dirs(&shared_java_dir(&game_dir)),
    },
    "memoryMb": {
      "total": memory.total_memory() / 1024 / 1024,
      "available": memory.available_memory() / 1024 / 1024,
    },
    "device": crate::auth::device_info(),
    "gameRunning": crate::commands::game_status().is_some(),
    "runtimes": list_dirs(&shared_runtimes_dir(&game_dir)),
    "selectedServer": server,
    "serverState": {
      "server": read_json_value(&server_state.join("server.json")),
      "content": read_json_value(&server_state.join("content.state.json")),
      "packMeta": Value::Object(state_pack_meta),
    },
    "serverMods": {
      "mods": list_files(&server_game.join("mods"), 500),
      "contentMods": list_files(&server_game.join("content").join("mods"), 500),
      "resourcepacks": list_files(&server_game.join("resourcepacks"), 200),
    },
  });

  let logs_dir = game_dir.join("logs");
  fs::create_dir_all(&logs_dir).map_err(|e| e.to_string())?;
  let now = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|elapsed| elapsed.as_millis())
    .unwrap_or(0);
  let path = logs_dir.join(format!("biomebay-diagnostics-{now}.zip"));
  let file = fs::File::create(&path).map_err(|e| e.to_string())?;
  let mut zip = zip::ZipWriter::new(file);

  add_entry(&mut zip, "diagnostics.json", json_pretty(&info).as_bytes())?;

  if let Some(log) = read_tail_redacted(&logs_dir.join("launcher.log")) {
    add_entry(&mut zip, "launcher.log", log.as_bytes())?;
  }

  let game_log = server_game.join("logs").join("game.log");
  if let Some(log) = read_tail_redacted(&game_log) {
    add_entry(&mut zip, "game.log", log.as_bytes())?;
  }

  for (archive_name, source) in [
    ("layout.json", game_dir.join("state").join("layout.json")),
    ("server.json", server_state.join("server.json")),
    ("content.state.json", server_state.join("content.state.json")),
  ] {
    if let Some(value) = read_json_value(&source) {
      add_entry(&mut zip, archive_name, json_pretty(&value).as_bytes())?;
    }
  }

  zip.finish().map_err(|e| e.to_string())?;
  crate::diag::info(format!("diagnostics: exported {}", path.display()));

  Ok(path.display().to_string())
}

#[cfg(test)]
mod tests {
  use super::redact;

  #[test]
  fn redaction_hides_tickets_tokens_and_signatures() {
    let ticket = "cjwwsjerq6ytlkcf36td25zcpdcnyeaqmilxnab5ua25ru3gwzlq";
    let text = format!(
      "server target lobby.{ticket}.play.fasberry.fun\nAuthorization: Bearer abcdef\n{{\"token\":\"secret\",\"ok\":true}}\nurl?X-Amz-Signature=deadbeef&x=1"
    );
    let clean = redact(&text);

    assert!(!clean.contains(ticket));
    assert!(!clean.contains("abcdef"));
    assert!(!clean.contains("secret"));
    assert!(!clean.contains("deadbeef"));
    assert!(clean.contains("[redacted-ticket]"));
    assert!(clean.contains("\"ok\":true"));
  }
}
