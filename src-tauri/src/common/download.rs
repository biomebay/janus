use futures_util::StreamExt;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use super::{
  cancel_signal, cancelled_error, ensure_not_cancelled, http_get, http_get_range, Job, Progress,
};

pub fn verify_sha256(path: &Path, expected: &str) -> bool {
  let Ok(mut file) = fs::File::open(path) else {
    return false;
  };
  let mut hasher = Sha256::new();
  if std::io::copy(&mut file, &mut hasher).is_err() {
    return false;
  }
  hex::encode(hasher.finalize()) == expected
}


pub async fn download_file(
  url: &str,
  path: &Path,
  job: Job,
  progress: Option<&Progress<'_>>,
) -> Result<(), String> {
  ensure_not_cancelled(job)?;
  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  let partial = path.with_file_name(format!(
    "{}.part",
    path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "file".into())
  ));
  let result = download_to(url, &partial, job, progress).await;

  match &result {
    Ok(()) => replace_file_atomic(&partial, path),
    Err(e) => {
      // Keep a verified partial for the next retry/launch; only cancellation clears it.
      if e == &cancelled_error() {
        let _ = fs::remove_file(&partial);
      }
      Err(e.clone())
    }
  }
}

/// Swaps a complete file into place via a sibling backup, keeping the old copy
/// until the new one is in position. Works on Windows where rename-over fails.
pub fn replace_file_atomic(source: &Path, target: &Path) -> Result<(), String> {
  if !source.is_file() {
    return Err(format!("{}: {}", crate::tr!("Файл не найден", "File not found"), source.display()));
  }
  if let Some(parent) = target.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  let name = target
    .file_name()
    .map(|value| value.to_string_lossy().to_string())
    .unwrap_or_else(|| "file".into());
  let backup = target.with_file_name(format!(".{name}.old"));
  let had_target = target.is_file();
  let _ = fs::remove_file(&backup);

  if had_target {
    fs::rename(target, &backup).or_else(|_| fs::copy(target, &backup).map(|_| ())).map_err(|e| e.to_string())?;
  }

  match fs::rename(source, target) {
    Ok(()) => {
      if had_target {
        let _ = fs::remove_file(&backup);
      }
      Ok(())
    }
    Err(rename_error) => {
      // Cross-device/cross-mount fallback still writes through a sibling temp.
      let staging = target.with_file_name(format!(".{name}.swap"));
      let _ = fs::remove_file(&staging);
      let copied = fs::copy(source, &staging).map(|_| ()).map_err(|e| e.to_string());
      if copied.is_ok() {
        if target.exists() {
          let _ = fs::remove_file(target);
        }
        if fs::rename(&staging, target).is_ok() {
          let _ = fs::remove_file(source);
          if had_target {
            let _ = fs::remove_file(&backup);
          }
          return Ok(());
        }
      }
      let _ = fs::remove_file(&staging);
      if had_target {
        let _ = fs::remove_file(target);
        let _ = fs::rename(&backup, target).or_else(|_| fs::copy(&backup, target).map(|_| ()));
      }
      Err(rename_error.to_string())
    }
  }
}

async fn download_to(
  url: &str,
  path: &Path,
  job: Job,
  progress: Option<&Progress<'_>>,
) -> Result<(), String> {
  ensure_not_cancelled(job)?;

  let existing = fs::metadata(path).map(|meta| meta.len()).unwrap_or(0);
  let response = if existing > 0 {
    tokio::select! {
      response = http_get_range(url, existing) => response?,
      _ = cancel_signal(job) => return Err(cancelled_error()),
    }
  } else {
    tokio::select! {
      response = http_get(url) => response?,
      _ = cancel_signal(job) => return Err(cancelled_error()),
    }
  };

  let status = response.status();
  let resumed = existing > 0 && status.as_u16() == 206;

  if !status.is_success() {
    if status.as_u16() == 416 {
      let _ = fs::remove_file(path);
    }
    let body = response.text().await.unwrap_or_default();
    let snippet: String = body.chars().take(200).collect();
    let message = format!("{url}: HTTP {status} {snippet}");

    crate::diag::error(&message);
    return Err(message);
  }
  let total = response.content_length().map(|length| length + if resumed { existing } else { 0 });

  let mut file = if resumed {
    fs::OpenOptions::new().append(true).open(path).map_err(|e| e.to_string())?
  } else {
    fs::File::create(path).map_err(|e| e.to_string())?
  };
  let mut received: u64 = if resumed { existing } else { 0 };
  let mut chunks = response.bytes_stream();
  loop {
    let next = tokio::select! {
      next = chunks.next() => next,
      _ = cancel_signal(job) => return Err(cancelled_error()),
    };
    let Some(item) = next else {
      break;
    };
    ensure_not_cancelled(job)?;
    let chunk = item.map_err(|e| e.to_string())?;
    file.write_all(&chunk).map_err(|e| e.to_string())?;
    received += chunk.len() as u64;
    if let Some(p) = progress {
      p.tick(received, total, false);
    }
  }
  if let Some(p) = progress {
    p.tick(received, total, true);
  }
  Ok(())
}

/// Runs hashing on the blocking pool so multi-GB jars do not stall async commands.
pub async fn verify_sha256_async(path: PathBuf, expected: String) -> bool {
  tauri::async_runtime::spawn_blocking(move || verify_sha256(&path, &expected))
    .await
    .unwrap_or(false)
}

pub async fn verify_sha1_async(path: PathBuf, expected: String) -> bool {
  tauri::async_runtime::spawn_blocking(move || verify_sha1(&path, &expected))
    .await
    .unwrap_or(false)
}

pub fn verify_sha1(path: &Path, expected: &str) -> bool {
  use sha1::{Digest, Sha1};

  let Ok(mut file) = fs::File::open(path) else {
    return false;
  };

  let mut hasher = Sha1::new();
  if std::io::copy(&mut file, &mut hasher).is_err() {
    return false;
  }

  hex::encode(hasher.finalize()) == expected
}

pub fn read_json<T: serde::de::DeserializeOwned>(path: &Path) -> Result<T, String> {
  let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
  serde_json::from_str(&raw).map_err(|e| e.to_string())
}

