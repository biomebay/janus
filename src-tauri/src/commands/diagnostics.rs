//! One-click diagnostics bundle with logs, versions and redacted state.

use crate::common::{get_game_dir, layout_server, server_game_dir, server_state_dir, shared_java_dir, shared_runtimes_dir};
use serde_json::{json, Value};
use crate::redact::{redact_json, redact_text};
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::Path;

const LOG_TAIL_BYTES: u64 = 2 * 1024 * 1024;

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

  Some(redact_text(&text))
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

pub(crate) struct ClientSnapshot {
  pub(crate) session_id: String,
  pub(crate) client_json: String,
  pub(crate) log: String,
}

fn run_command_timeout(command: &mut std::process::Command, timeout: std::time::Duration) -> bool {
  let Ok(mut child) = command.spawn() else {
    return false;
  };
  let started = std::time::Instant::now();

  loop {
    match child.try_wait() {
      Ok(Some(status)) => return status.success(),
      Ok(None) => {
        if started.elapsed() >= timeout {
          let _ = child.kill();
          let _ = child.wait();
          return false;
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
      }
      Err(_) => {
        let _ = child.kill();
        let _ = child.wait();
        return false;
      }
    }
  }
}

/// Captures the desktop so support sees what the player saw at report time.
fn capture_screenshot(path: &Path) -> bool {
  let _ = fs::remove_file(path);
  let path_text = path.to_string_lossy().to_string();

  let success = if cfg!(target_os = "windows") {
    let escaped = path_text.replace('\'', "''");
    let script = format!(
      "Add-Type -AssemblyName System.Windows.Forms; Add-Type -AssemblyName System.Drawing; \
       $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; \
       if ($b.Width -le 0 -or $b.Height -le 0) {{ exit 1 }}; \
       $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; \
       $g=[System.Drawing.Graphics]::FromImage($bmp); \
       $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size); \
       $bmp.Save('{escaped}',[System.Drawing.Imaging.ImageFormat]::Png); \
       $g.Dispose(); $bmp.Dispose()"
    );
    let mut command = std::process::Command::new("powershell.exe");
    crate::common::no_console(&mut command);
    command.arg("-NoProfile").arg("-NonInteractive").arg("-Command").arg(&script);
    run_command_timeout(&mut command, std::time::Duration::from_secs(8))
  } else if cfg!(target_os = "macos") {
    let mut command = std::process::Command::new("screencapture");
    command.arg("-x").arg(&path_text);
    run_command_timeout(&mut command, std::time::Duration::from_secs(8))
  } else {
    let mut captured = false;
    for program in ["gnome-screenshot", "scrot", "import"] {
      let mut command = std::process::Command::new(program);
      match program {
        "gnome-screenshot" => {
          command.arg("-f").arg(&path_text);
        }
        "scrot" => {
          command.arg(&path_text);
        }
        _ => {
          command.arg("-window").arg("root").arg(&path_text);
        }
      }
      if run_command_timeout(&mut command, std::time::Duration::from_secs(6)) && path.is_file() {
        captured = true;
        break;
      }
    }
    captured
  };

  success && path.is_file() && fs::metadata(path).map(|meta| meta.len() > 0).unwrap_or(false)
}

async fn create_bundle(
  server: Option<String>,
  snapshot: Option<ClientSnapshot>,
  fallback_session: &str,
) -> Result<(String, String), String> {
  let game_dir = get_game_dir();
  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value));
  let server_key = layout_server(server.as_deref()).to_string();
  let server_game = server_game_dir(&game_dir, &server_key);
  let server_state = server_state_dir(&game_dir, &server_key);
  let session_id = snapshot
    .as_ref()
    .map(|item| item.session_id.trim().to_string())
    .filter(|value| !value.is_empty())
    .or_else(|| {
      let current = fallback_session.trim();
      (!current.is_empty()).then(|| current.to_string())
    })
    .unwrap_or_default();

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

  let snapshot_value = snapshot
    .as_ref()
    .and_then(|item| serde_json::from_str::<Value>(&item.client_json).ok());

  let info = redact_json(&json!({
    "launcherVersion": crate::common::version(),
    "locale": crate::common::locale_setting(),
    "sessionId": if session_id.is_empty() { Value::Null } else { Value::String(session_id.clone()) },
    "client": snapshot_value.clone(),
    "os": std::env::consts::OS,
    "arch": std::env::consts::ARCH,
    "gameDir": redact_text(&game_dir.display().to_string()),
    "layout": read_json_value(&game_dir.join("state").join("layout.json")),
    "java": {
      "path": redact_text(&java),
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
  }));

  let logs_dir = game_dir.join("logs");
  fs::create_dir_all(&logs_dir).map_err(|e| e.to_string())?;
  let now = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|elapsed| elapsed.as_millis())
    .unwrap_or(0);
  let screenshot = if snapshot.is_some() {
    let shot_path = logs_dir.join(format!("support-screenshot-{now}.png"));
    let bytes = if capture_screenshot(&shot_path) {
      fs::read(&shot_path).ok()
    } else {
      None
    };
    let _ = fs::remove_file(&shot_path);
    bytes
  } else {
    None
  };
  let safe_session: String = session_id
    .chars()
    .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
    .take(48)
    .collect();
  let file_name = if snapshot.is_some() {
    if safe_session.is_empty() {
      format!("biomebay-support-{now}.zip")
    } else {
      format!("biomebay-support-{safe_session}-{now}.zip")
    }
  } else {
    format!("biomebay-diagnostics-{now}.zip")
  };
  let path = logs_dir.join(file_name);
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

  if let Some(snapshot) = &snapshot {
    if let Some(value) = &snapshot_value {
      let value = redact_json(value);
      add_entry(&mut zip, "client.json", json_pretty(&value).as_bytes())?;
    } else if !snapshot.client_json.trim().is_empty() {
      add_entry(&mut zip, "client.json", redact_text(&snapshot.client_json).as_bytes())?;
    }
    if !snapshot.log.trim().is_empty() {
      add_entry(&mut zip, "client.log", redact_text(&snapshot.log).as_bytes())?;
    }
  }

  if let Some(bytes) = &screenshot {
    add_entry(&mut zip, "screenshot.png", bytes)?;
  }

  for (archive_name, source) in [
    ("layout.json", game_dir.join("state").join("layout.json")),
    ("server.json", server_state.join("server.json")),
    ("content.state.json", server_state.join("content.state.json")),
  ] {
    if let Some(value) = read_json_value(&source) {
      let value = redact_json(&value);
      add_entry(&mut zip, archive_name, json_pretty(&value).as_bytes())?;
    }
  }

  zip.finish().map_err(|e| e.to_string())?;
  crate::diag::info(format!("diagnostics: exported {}", path.display()));

  Ok((path.display().to_string(), session_id))
}

#[tauri::command]
pub async fn diagnostics_export(server: Option<String>) -> Result<String, String> {
  let session = super::attest::current_session_id();
  create_bundle(server, None, &session).await.map(|(path, _)| path)
}

pub(crate) async fn support_bundle(
  server: Option<&str>,
  snapshot: ClientSnapshot,
  fallback_session: &str,
) -> Result<(String, String), String> {
  let fallback = if fallback_session.trim().is_empty() {
    super::attest::current_session_id()
  } else {
    fallback_session.to_string()
  };
  create_bundle(server.map(str::to_string), Some(snapshot), &fallback).await
}

#[cfg(test)]
mod tests {
  use crate::redact::redact_text as redact;

  #[test]
  fn redaction_hides_tickets_tokens_and_signatures() {
    let ticket = "cjwwsjerq6ytlkcf36td25zcpdcnyeaqmilxnab5ua25ru3gwzlq";
    let text = format!(
      "server target lobby.{ticket}.play.biomebay.gg\nAuthorization: Bearer abcdef\n{{\"token\":\"secret\",\"ok\":true}}\nurl?X-Amz-Signature=deadbeef&x=1"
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
