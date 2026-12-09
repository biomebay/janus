use serde::Serialize;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressPayload {
  pub message: String,
  /// Absent on retries: the UI keeps the percentage it already shows.
  #[serde(skip_serializing_if = "Option::is_none")]
  pub percentage: Option<f64>,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub received: Option<u64>,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub total: Option<u64>,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub bytes_per_second: Option<u64>,
}

pub fn emit_progress(app: &AppHandle, event: &str, payload: ProgressPayload) {
  app.emit(event, payload).ok();
}

/// Progress of a background install, addressed to one server card.
#[derive(Clone, Serialize)]
pub struct PrefetchProgress {
  pub server: String,
  pub message: String,
  pub percentage: f64,
}

pub fn emit_prefetch(app: &AppHandle, server: &str, message: impl Into<String>, percentage: f64) {
  app
    .emit(
      "prefetch-progress",
      PrefetchProgress {
        server: server.to_string(),
        message: message.into(),
        percentage,
      },
    )
    .ok();
}

/// Where stage progress is reported: a plain progress bar event or the card of
/// the server whose runtime is being installed in the background.
#[derive(Clone)]
pub enum Sink {
  /// A progress bar event (`download-progress`, `pack-progress`).
  Event(&'static str),
  /// A background install of one server, shown on its catalog card.
  Server(String),
}

impl Sink {
  /// Reports a stage boundary: no bytes, only a message and a percentage.
  pub fn emit(&self, app: &AppHandle, message: impl Into<String>, percentage: f64) {
    match self {
      Sink::Event(event) => emit_progress(
        app,
        event,
        ProgressPayload {
          message: message.into(),
          percentage: Some(percentage),
          received: None,
          total: None,
          bytes_per_second: None,
        },
      ),
      Sink::Server(server) => emit_prefetch(app, server, message, percentage),
    }
  }
}

pub struct Progress<'a> {
  app: &'a AppHandle,
  sink: Sink,
  message: String,
  from: f64,
  to: f64,
  state: std::sync::Mutex<TickState>,
}

struct TickState {
  last_emit: Instant,
  last_bytes: u64,
}

impl<'a> Progress<'a> {
  pub fn new(app: &'a AppHandle, sink: Sink, message: impl Into<String>, from: f64, to: f64) -> Self {
    Progress {
      app,
      sink,
      message: message.into(),
      from,
      to,
      state: std::sync::Mutex::new(TickState {
        last_emit: Instant::now(),
        last_bytes: 0,
      }),
    }
  }

  pub fn tick(&self, received: u64, total: Option<u64>, force: bool) {
    let mut state = match self.state.lock() {
      Ok(state) => state,
      Err(poisoned) => poisoned.into_inner(),
    };
    let now = Instant::now();
    let dt = now.duration_since(state.last_emit);
    if !force && dt < Duration::from_millis(150) {
      return;
    }

    let percentage = total.map_or(self.from, |t| {
      if t == 0 {
        self.to
      } else {
        self.from + (received as f64 / t as f64) * (self.to - self.from)
      }
    });

    match &self.sink {
      Sink::Event(event) => {
        let bytes_per_second = if dt.as_secs_f64() > 0.0 {
          Some((received.saturating_sub(state.last_bytes) as f64 / dt.as_secs_f64()) as u64)
        } else {
          None
        };

        emit_progress(
          self.app,
          event,
          ProgressPayload {
            message: self.message.clone(),
            percentage: Some(percentage),
            received: Some(received),
            total,
            bytes_per_second,
          },
        );
      }
      Sink::Server(server) => emit_prefetch(self.app, server, self.message.clone(), percentage),
    }

    state.last_emit = now;
    state.last_bytes = received;
  }
}
