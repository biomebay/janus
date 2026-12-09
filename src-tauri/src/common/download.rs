use futures_util::StreamExt;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use super::{cancel_signal, cancelled_error, ensure_not_cancelled, http_get, Job, Progress};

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
    Ok(()) => {
      // Windows cannot rename over an existing file, so the old copy is dropped
      // only now: a failed download must never destroy the working one.
      if path.exists() {
        let _ = fs::remove_file(path);
      }
      fs::rename(&partial, path)
        .or_else(|_| {
          fs::copy(&partial, path).map(|_| {
            let _ = fs::remove_file(&partial);
          })
        })
        .map_err(|e| e.to_string())?;
      Ok(())
    }
    Err(e) => {
      let _ = fs::remove_file(&partial);
      Err(e.clone())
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

  // The request itself can hang on a dead CDN, so it races the cancel too.
  let response = tokio::select! {
    response = http_get(url) => response?,
    _ = cancel_signal(job) => return Err(cancelled_error()),
  };

  if !response.status().is_success() {
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    let snippet: String = body.chars().take(200).collect();
    let message = format!("{url}: HTTP {status} {snippet}");

    crate::diag::error(&message);
    return Err(message);
  }
  let total = response.content_length();

  let mut file = fs::File::create(path).map_err(|e| e.to_string())?;
  let mut received: u64 = 0;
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

/// Hashing a multi-gigabyte jar on the async runtime stalls every other command,
/// so the pipelines await the blocking pool instead.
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

