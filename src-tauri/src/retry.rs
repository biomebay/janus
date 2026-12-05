use std::future::Future;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::common::{Job, ProgressPayload};

pub const ATTEMPTS: u32 = 4;

pub fn emit(app: &AppHandle, message: impl Into<String>, percentage: f64) {
  app
    .emit(
      "download-progress",
      ProgressPayload {
        message: message.into(),
        percentage: Some(percentage),
        received: None,
        total: None,
        bytes_per_second: None,
      },
    )
    .ok();
}

/// Message without a percentage: a retry is not a new stage, so the bar keeps
/// the last real value instead of dropping back to zero.
pub fn emit_message(app: &AppHandle, message: impl Into<String>) {
  app
    .emit(
      "download-progress",
      ProgressPayload {
        message: message.into(),
        percentage: None,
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
pub async fn with_retry<'a, T, E, F>(
  app: &AppHandle,
  label: &str,
  job: Option<Job>,
  mut f: F,
) -> Result<T, E>
where
  F: FnMut() -> std::pin::Pin<Box<dyn Future<Output = Result<T, E>> + Send + 'a>>,
  E: std::fmt::Display + From<String>,
{
  let mut last = None;

  for attempt in 1..=ATTEMPTS {
    match f().await {
      Ok(value) => return Ok(value),
      Err(error) => {
        last = Some(error);
        if attempt < ATTEMPTS {
          emit_message(app, format!("{label}: {} {attempt}/{ATTEMPTS}", crate::tr!("повтор", "retry")));
          // A backoff is a pause: the player pressing stop during it must not
          // wait for the remaining attempts.
          match job {
            Some(job) => tokio::select! {
              _ = tokio::time::sleep(backoff(attempt)) => {}
              _ = crate::common::cancel_signal(job) => return Err(E::from(crate::common::cancelled_error())),
            },
            None => tokio::time::sleep(backoff(attempt)).await,
          }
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
  job: Job,
  sha1: Option<&str>,
  progress: Option<&crate::common::Progress<'_>>,
) -> Result<(), String> {
  for attempt in 1..=ATTEMPTS {
    crate::diag::info(format!("download attempt {attempt}/{ATTEMPTS}: {url}"));

    let result = crate::common::download_file(url, path, job, progress).await;

    match result {
      Ok(()) => {
        let matches = match sha1 {
          Some(expected) => crate::common::verify_sha1_async(path.to_path_buf(), expected.to_string()).await,
          None => true,
        };

        if matches {
          return Ok(());
        }

        crate::diag::warn(format!("{url}: {}", crate::tr!("sha1 mismatch, перезагрузка", "sha1 mismatch, re-downloading")));
        let _ = std::fs::remove_file(path);
      }
      Err(error) => {
        crate::diag::warn(format!("{url}: {} {attempt}/{ATTEMPTS}: {error}", crate::tr!("попытка не удалась", "attempt failed")));
        if attempt == ATTEMPTS {
          crate::diag::error(format!("{url}: {} {ATTEMPTS}: {error}", crate::tr!("сдался после попыток", "giving up after attempts")));
          return Err(error);
        }
      }
    }

    if attempt < ATTEMPTS {
      emit_message(app, format!("{} {attempt}/{ATTEMPTS}", crate::tr!("Повтор загрузки", "Retry download")));
      tokio::time::sleep(backoff(attempt)).await;
    }
  }

  Err(format!("{url}: {} {ATTEMPTS}", crate::tr!("не удалось скачать после попыток", "failed to download after attempts")))
}
