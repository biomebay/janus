use std::future::Future;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::common::{Progress, ProgressPayload};

/// How many times a single network step is attempted before giving up.
pub const ATTEMPTS: u32 = 4;

pub fn emit(app: &AppHandle, message: impl Into<String>, percentage: f64) {
  app
    .emit(
      "download-progress",
      ProgressPayload {
        message: message.into(),
        percentage,
        received: None,
        total: None,
        bytes_per_second: None,
      },
    )
    .ok();
}

fn backoff(attempt: u32) -> Duration {
  Duration::from_millis(400 * 2u64.pow(attempt.saturating_sub(1).min(4)))
}

/// Retries `f` with exponential backoff, reporting every retry to the UI.
pub async fn with_retry<'a, T, E, F>(app: &AppHandle, label: &str, mut f: F) -> Result<T, E>
where
  F: FnMut() -> std::pin::Pin<Box<dyn Future<Output = Result<T, E>> + Send + 'a>>,
  E: std::fmt::Display,
{
  let mut last = None;

  for attempt in 1..=ATTEMPTS {
    match f().await {
      Ok(value) => return Ok(value),
      Err(error) => {
        last = Some(error);
        if attempt < ATTEMPTS {
          emit(app, format!("{label}: повтор {attempt}/{ATTEMPTS}"), 0.0);
          tokio::time::sleep(backoff(attempt)).await;
        }
      }
    }
  }

  Err(last.expect("ATTEMPTS is at least 1"))
}

/// Downloads a file and verifies its sha1, re-downloading on mismatch or I/O error.
pub async fn download_verified(
  app: &AppHandle,
  url: &str,
  path: &std::path::Path,
  sha1: Option<&str>,
  mut progress: Option<&mut Progress<'_>>,
) -> Result<(), String> {
  for attempt in 1..=ATTEMPTS {
    crate::diag::info(format!("download attempt {attempt}/{ATTEMPTS}: {url}"));

    let result = crate::common::download_file(url, path, progress.as_deref_mut()).await;

    match result {
      Ok(()) => {
        let matches = sha1.map_or(true, |expected| crate::common::verify_sha1(path, expected));

        if matches {
          return Ok(());
        }

        crate::diag::warn(format!("{url}: sha1 mismatch, перезагрузка"));
        let _ = std::fs::remove_file(path);
      }
      Err(error) => {
        crate::diag::warn(format!("{url}: попытка {attempt}/{ATTEMPTS} не удалась: {error}"));
        if attempt == ATTEMPTS {
          crate::diag::error(format!("{url}: сдался после {ATTEMPTS} попыток: {error}"));
          return Err(error);
        }
      }
    }

    if attempt < ATTEMPTS {
      emit(app, format!("Повтор загрузки {attempt}/{ATTEMPTS}"), 0.0);
      tokio::time::sleep(backoff(attempt)).await;
    }
  }

  Err(format!("{url}: не удалось скачать после {ATTEMPTS} попыток"))
}
