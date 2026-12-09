use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

/// One cancellable pipeline: a launch, a prefetch or a pack update. Each flow
/// owns its flag, so stopping one cannot abort another.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Job {
  Play,
  Prefetch,
  Pack,
}

static PLAY_CANCEL: AtomicBool = AtomicBool::new(false);
static PREFETCH_CANCEL: AtomicBool = AtomicBool::new(false);
static PACK_CANCEL: AtomicBool = AtomicBool::new(false);

impl Job {
  fn flag(self) -> &'static AtomicBool {
    match self {
      Job::Play => &PLAY_CANCEL,
      Job::Prefetch => &PREFETCH_CANCEL,
      Job::Pack => &PACK_CANCEL,
    }
  }

  pub fn request(self) {
    self.flag().store(true, Ordering::Relaxed);
  }

  /// Clears the flag for a job that must not inherit an earlier stop (a pack
  /// update started after the player quit the game, for example).
  pub fn reset(self) {
    self.flag().store(false, Ordering::Relaxed);
  }

  pub fn cancelled(self) -> bool {
    self.flag().load(Ordering::Relaxed)
  }
}

/// Sentinel error the UI recognizes as "the player pressed stop". It carries no
/// message on purpose: a cancel is not a failure and must not be toasted.
pub const CANCELLED: &str = "__janus_cancelled__";

pub fn cancelled_error() -> String {
  CANCELLED.to_string()
}

pub fn ensure_not_cancelled(job: Job) -> Result<(), String> {
  if job.cancelled() {
    Err(cancelled_error())
  } else {
    Ok(())
  }
}

/// Resolves once the job was stopped. Polling keeps a stalled socket, a slow
/// extraction or a retry backoff from outliving the cancel.
pub async fn cancel_signal(job: Job) {
  while !job.cancelled() {
    tokio::time::sleep(Duration::from_millis(100)).await;
  }
}

#[cfg(test)]
mod tests {
  use super::Job;

  #[test]
  fn stopping_one_job_keeps_the_others_running() {
    Job::Play.reset();
    Job::Prefetch.reset();
    Job::Pack.reset();

    Job::Prefetch.request();

    assert!(Job::Prefetch.cancelled());
    assert!(!Job::Play.cancelled());
    assert!(!Job::Pack.cancelled());

    Job::Prefetch.reset();
  }
}
