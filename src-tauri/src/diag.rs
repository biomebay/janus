use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::OnceLock;

fn log_path() -> PathBuf {
  crate::common::get_game_dir().join("logs").join("launcher.log")
}

static READY: OnceLock<()> = OnceLock::new();

fn ensure_dir() {
  READY.get_or_init(|| {
    if let Some(parent) = log_path().parent() {
      let _ = fs::create_dir_all(parent);
    }

    crate::common::rotate_log(&log_path(), 5 * 1024 * 1024);
  });
}

pub fn path_display() -> String {
  log_path().display().to_string()
}

fn write(level: &str, message: &str) {
  ensure_dir();
  let message = crate::redact::redact_text(message);
  eprintln!("[{level}] {message}");

  let stamp = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|d| d.as_secs())
    .unwrap_or(0);

  if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path()) {
    let _ = writeln!(file, "{stamp} {level} {message}");
  }
}

pub fn info(message: impl AsRef<str>) {
  write("INFO", message.as_ref());
}

pub fn warn(message: impl AsRef<str>) {
  write("WARN", message.as_ref());
}

pub fn error(message: impl AsRef<str>) {
  write("ERROR", message.as_ref());
}

/// Includes the source chain so DNS/TLS/connect errors are visible.
pub fn describe_reqwest(url: &str, error: &reqwest::Error) -> String {
  let mut parts = vec![format!("url={}", crate::redact::redact_url(url))];

  if error.is_timeout() {
    parts.push("kind=timeout".into());
  }
  if error.is_connect() {
    parts.push("kind=connect".into());
  }
  if error.is_request() {
    parts.push("kind=request".into());
  }
  if error.is_body() {
    parts.push("kind=body".into());
  }

  parts.push(format!("error={}", crate::redact::redact_text(&format!("{error}"))));

  let mut source = std::error::Error::source(error);
  let mut depth = 0;

  while let Some(cause) = source {
    parts.push(format!("cause={}", crate::redact::redact_text(&format!("{cause}"))));
    source = cause.source();
    depth += 1;
    if depth > 5 {
      break;
    }
  }

  parts.join(" | ")
}
