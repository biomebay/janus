//! Redaction shared by the log writer and diagnostics exports.

use serde_json::{Map, Value};

fn is_ticket_char(ch: char) -> bool {
  ch.is_ascii_lowercase() || ('2'..='7').contains(&ch)
}

pub(crate) fn redact_tickets(text: &str) -> String {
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
  "access_token=",
  "clienttoken=",
  "client_token=",
  "refreshtoken=",
  "refresh_token=",
  "token=",
  "nickname=",
  "username=",
  "password=",
  "secret=",
  "signature=",
  "x-amz-signature=",
  "x-amz-credential=",
  "x-amz-security-token=",
  "\"token\":",
  "\"accesstoken\":",
  "\"access_token\":",
  "\"clienttoken\":",
  "\"client_token\":",
  "\"refreshtoken\":",
  "\"refresh_token\":",
  "\"password\":",
  "\"secret\":",
  "\"signature\":",
  "\"authorization\":",
  "\"cookie\":",
  "\"set-cookie\":",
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
pub(crate) fn redact_text(text: &str) -> String {
  let mut redacted = redact_tickets(text);
  redacted = redacted.lines().map(redact_markers).collect::<Vec<_>>().join("\n");

  if let Some(home) = directories::BaseDirs::new().map(|base| base.home_dir().to_string_lossy().to_string()) {
    if !home.is_empty() {
      let mut variants = vec![
        home.clone(),
        home.replace('\\', "/"),
        home.replace('/', "\\"),
        home.replace('\\', "\\\\"),
      ];
      variants.sort();
      variants.dedup();

      for variant in variants {
        if !variant.is_empty() {
          redacted = redacted.replace(&variant, "~");
        }
      }
    }
  }

  redacted
}

/// Drops query/fragment credentials from a URL before it reaches logs or exports.
pub(crate) fn redact_url(url: &str) -> String {
  if let Ok(mut parsed) = reqwest::Url::parse(url) {
    if !parsed.username().is_empty() {
      let _ = parsed.set_username("***");
    }
    if parsed.password().is_some() {
      let _ = parsed.set_password(Some("***"));
    }
    parsed.set_query(None);
    parsed.set_fragment(None);
    return parsed.to_string();
  }

  redact_text(url)
}

fn is_sensitive_key(key: &str) -> bool {
  let lower = key.to_ascii_lowercase();
  lower.contains("token")
    || lower.contains("password")
    || lower.contains("secret")
    || lower.contains("signature")
    || lower.contains("authorization")
    || lower.contains("cookie")
    || lower == "reauth"
    || lower == "x-biomebay-reauth"
}

pub(crate) fn redact_json(value: &Value) -> Value {
  match value {
    Value::Object(map) => {
      let mut out = Map::with_capacity(map.len());

      for (key, value) in map {
        let lower = key.to_ascii_lowercase();
        let clean = if is_sensitive_key(key) {
          Value::String("***".to_string())
        } else if lower == "url" || lower.ends_with("url") {
          match value {
            Value::String(text) => Value::String(redact_url(text)),
            other => redact_json(other),
          }
        } else {
          redact_json(value)
        };

        out.insert(key.clone(), clean);
      }

      Value::Object(out)
    }
    Value::Array(items) => Value::Array(items.iter().map(redact_json).collect()),
    Value::String(text) => Value::String(redact_text(text)),
    other => other.clone(),
  }
}

#[cfg(test)]
mod tests {
  use super::{redact_json, redact_text, redact_url};
  use serde_json::json;

  #[test]
  fn redaction_hides_tickets_tokens_and_signatures() {
    let ticket = "cjwwsjerq6ytlkcf36td25zcpdcnyeaqmilxnab5ua25ru3gwzlq";
    let text = format!(
      "server target lobby.{ticket}.play.biomebay.gg\nAuthorization: Bearer abcdef\n{{\"token\":\"secret\",\"ok\":true}}\nurl?X-Amz-Signature=deadbeef&x=1"
    );
    let clean = redact_text(&text);

    assert!(!clean.contains(ticket));
    assert!(!clean.contains("abcdef"));
    assert!(!clean.contains("secret"));
    assert!(!clean.contains("deadbeef"));
    assert!(clean.contains("[redacted-ticket]"));
    assert!(clean.contains("\"ok\":true"));
  }

  #[test]
  fn redaction_handles_structured_json_and_presigned_urls() {
    let value = json!({
      "client": {
        "access_token": "secret-access",
        "token": "secret-token",
        "ok": true
      },
      "serverState": {
        "packMeta": {
          "url": "https://volume.biomebay.gg/pack.zip?X-Amz-Signature=deadbeef&X-Amz-Credential=cred",
          "sha256": "abc"
        }
      }
    });
    let clean = redact_json(&value);
    let text = serde_json::to_string(&clean).unwrap();

    assert!(!text.contains("secret-access"));
    assert!(!text.contains("secret-token"));
    assert!(!text.contains("deadbeef"));
    assert!(!text.contains("cred"));
    assert!(text.contains("\"ok\":true"));
    assert!(text.contains("https://volume.biomebay.gg/pack.zip"));
  }

  #[test]
  fn redacted_url_keeps_only_origin_and_path() {
    assert_eq!(
      redact_url("https://volume.biomebay.gg/pack.zip?X-Amz-Signature=deadbeef#frag"),
      "https://volume.biomebay.gg/pack.zip"
    );
  }
}
