use futures_util::StreamExt;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

pub const FOLDER_NAME: &str = ".biomebay";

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

include!(concat!(env!("OUT_DIR"), "/build_env.rs"));

/// Public API origin, overridable at build time for staging (`API_BASE`).
pub fn api_base() -> &'static str {
  if API_BASE_OVERRIDE.is_empty() {
    "https://api.fasberry.fun"
  } else {
    API_BASE_OVERRIDE
  }
}

/// Public object-storage origin (`VOLUME_URL` at build time).
pub fn volume_base() -> &'static str {
  if VOLUME_BASE_OVERRIDE.is_empty() {
    "https://volume.fasberry.fun"
  } else {
    VOLUME_BASE_OVERRIDE
  }
}

/// Host of an absolute https url, without credentials or port.
fn https_host(url: &str) -> Option<&str> {
  let rest = url.strip_prefix("https://")?;
  let host = rest.split(['/', '?', '#']).next()?;
  // `https://user@host` must not pass as `user@host`, and a bare host must not
  // swallow the port.
  let host = host.rsplit_once('@').map_or(host, |(_, host)| host);
  let host = host.split(':').next()?;

  (!host.is_empty()).then_some(host)
}

/// Requests to our own API/volume carry the session token. Hosts are compared
/// exactly, so `api.fasberry.fun.attacker.tld` never sees the bearer token.
pub fn needs_auth(url: &str) -> bool {
  let Some(host) = https_host(url) else {
    return false;
  };

  Some(host) == https_host(volume_base()) || Some(host) == https_host(api_base())
}

pub fn http_client() -> Result<&'static reqwest::Client, String> {
  static CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

  CLIENT
    .get_or_init(|| {
      reqwest::Client::builder()
        .user_agent("janus/0.1.0")
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(180))
        .tcp_keepalive(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
    })
    .as_ref()
    .map_err(|e| e.clone())
}

pub async fn http_get(url: &str) -> Result<reqwest::Response, String> {
  let mut request = http_client()?.get(url);

  if needs_auth(url) {
    if let Some(token) = crate::auth::load_token() {
      request = request.header("Authorization", format!("Bearer {token}"));
    }
  }

  request
    .send()
    .await
    .map_err(|e| crate::diag::describe_reqwest(url, &e))
}

/// Hides the console window a child process would spawn on Windows; the
/// launcher is a GUI app, so every helper would flash a cmd window otherwise.
pub fn no_console(command: &mut std::process::Command) {
  #[cfg(target_os = "windows")]
  {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
  }

  #[cfg(not(target_os = "windows"))]
  {
    let _ = command;
  }
}

/// Launcher config directory, independent of the game install location.
pub fn launcher_dir() -> PathBuf {
  directories::BaseDirs::new()
    .map(|base| base.config_dir().join(FOLDER_NAME))
    .unwrap_or_else(|| PathBuf::from(FOLDER_NAME))
}

#[derive(Default, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherConfig {
  #[serde(default)]
  game_dir: Option<String>,
  #[serde(default)]
  java_path: Option<String>,
  #[serde(default)]
  locale: Option<String>,
}

fn launcher_config_path() -> PathBuf {
  launcher_dir().join("config.json")
}

fn read_launcher_config() -> LauncherConfig {
  std::fs::read_to_string(launcher_config_path())
    .ok()
    .and_then(|raw| serde_json::from_str(&raw).ok())
    .unwrap_or_default()
}

fn write_launcher_config(config: &LauncherConfig) -> Result<(), String> {
  let path = launcher_config_path();

  if let Some(dir) = path.parent() {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  }

  let raw = serde_json::to_vec_pretty(config).map_err(|e| e.to_string())?;
  std::fs::write(&path, raw).map_err(|e| e.to_string())
}

fn expand_home(raw: &str) -> PathBuf {
  if let Some(rest) = raw.strip_prefix("~/") {
    if let Some(home) = directories::BaseDirs::new().map(|base| base.home_dir().to_path_buf()) {
      return home.join(rest);
    }
  }

  PathBuf::from(raw)
}

/// Game install directory: configured, or the launcher directory by default.
pub fn get_game_dir() -> PathBuf {
  read_launcher_config()
    .game_dir
    .map(|raw| expand_home(&raw))
    .filter(|path| !path.as_os_str().is_empty())
    .unwrap_or_else(launcher_dir)
}

fn java_binary() -> &'static str {
  if cfg!(windows) { "java.exe" } else { "java" }
}

fn java_candidates() -> Vec<PathBuf> {
  let mut candidates = Vec::new();

  if let Ok(home) = std::env::var("JAVA_HOME") {
    candidates.push(Path::new(&home).join("bin").join(java_binary()));
  }

  let roots: Vec<PathBuf> = if cfg!(windows) {
    ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
      .iter()
      .filter_map(|name| std::env::var(name).ok())
      .flat_map(|base| {
        ["Java", "Eclipse Adoptium", "Eclipse Foundation", "Zulu", "Microsoft", "Amazon Corretto", "BellSoft"]
          .iter()
          .map(move |vendor| Path::new(&base).join(vendor))
      })
      .collect()
  } else {
    vec![
      PathBuf::from("/Library/Java/JavaVirtualMachines"),
      PathBuf::from("/opt/homebrew/opt"),
      PathBuf::from("/usr/local/opt"),
    ]
  };

  for root in roots {
    let Ok(entries) = std::fs::read_dir(&root) else { continue };

    for entry in entries.flatten() {
      let base = entry.path();
      // macOS bundles keep the binary under Contents/Home, Windows vendored JDKs
      // put it in bin/ directly.
      candidates.push(base.join("Contents/Home/bin").join(java_binary()));
      candidates.push(base.join("bin").join(java_binary()));
      candidates.push(base.join("Contents/Home/jre/bin").join(java_binary()));
    }
  }

  candidates
}

/// Configured JRE, or the first usable one found on the machine.
pub fn resolve_java() -> String {
  if let Some(configured) = read_launcher_config().java_path {
    if !configured.trim().is_empty() {
      return configured;
    }
  }

  let candidates: Vec<PathBuf> = java_candidates()
    .into_iter()
    .filter(|path| path.is_file())
    .collect();

  // 1.20.4 needs 17+ and Fabric prefers 21. A stale JAVA_HOME on Java 8 would
  // otherwise win and the game would die with UnsupportedClassVersionError.
  candidates
    .iter()
    .find(|path| java_major(path).is_some_and(|major| major >= 17))
    .or_else(|| candidates.first())
    .map(|path| path.display().to_string())
    .unwrap_or_else(|| "java".to_string())
}

/// Best installed Java for `required`: an exact major first, then the oldest
/// newer one. A newer JVM runs an older Minecraft; an older one never does.
pub fn java_for_major(required: u32) -> Option<(PathBuf, u32)> {
  let mut candidates: Vec<PathBuf> = Vec::new();

  if let Some(configured) = read_launcher_config().java_path {
    let trimmed = configured.trim();
    if !trimmed.is_empty() {
      candidates.push(PathBuf::from(trimmed));
    }
  }

  candidates.extend(java_candidates().into_iter().filter(|path| path.is_file()));
  candidates.push(PathBuf::from(if cfg!(windows) { "java.exe" } else { "java" }));

  let mut best: Option<(PathBuf, u32)> = None;

  for path in candidates {
    let Some(major) = java_major(&path) else { continue };
    if major < required {
      continue;
    }

    match &best {
      None => best = Some((path, major)),
      Some((_, current)) if major < *current => best = Some((path, major)),
      // Same major: keep the first candidate.
      Some((_, current)) if major == *current => {}
      _ => {}
    }
  }

  if let Some((_, major)) = &best {
    if *major != required {
      crate::diag::warn(format!(
        "java {required}: using Java {major}; no exact match installed"
      ));
    }
  }

  best
}

/// Major version reported by `java -version`, if the binary answers at all.
pub fn java_major(path: &Path) -> Option<u32> {
  let mut command = std::process::Command::new(path);
  no_console(&mut command);

  let output = command.arg("-version").output().ok()?;
  let text = String::from_utf8_lossy(&output.stderr);

  parse_java_major(&text)
}

/// `openjdk version "1.8.0_402"` -> 8, `"21.0.1"` -> 21.
fn parse_java_major(text: &str) -> Option<u32> {
  let line = text.lines().next()?;
  let quoted = line.split('"').nth(1)?;
  let mut parts = quoted.split('.');

  let first = parts.next()?;

  if first == "1" {
    parts.next()?.parse().ok()
  } else {
    first.parse().ok()
  }
}

/// Locale saved by the UI; Russian is the default.
pub fn locale_setting() -> String {
  read_launcher_config().locale.unwrap_or_else(|| "ru".to_string())
}

pub fn set_locale_setting(code: &str) -> Result<(), String> {
  let mut config = read_launcher_config();
  config.locale = Some(code.to_string());
  write_launcher_config(&config)
}

/// Stores the JRE override. Empty path resets to auto-detection.
pub fn set_java_path(raw: Option<&str>) -> Result<String, String> {
  let mut config = read_launcher_config();

  match raw.map(str::trim).filter(|value| !value.is_empty()) {
    Some(value) => {
      let path = expand_home(value);
      if !path.is_file() {
        return Err(format!("{}: {}", crate::tr!("Не найден файл", "File not found"), path.display()));
      }
      config.java_path = Some(path.display().to_string());
      write_launcher_config(&config)?;
      Ok(path.display().to_string())
    }
    None => {
      config.java_path = None;
      write_launcher_config(&config)?;
      Ok(resolve_java())
    }
  }
}

/// Rejects manifest paths that could escape the game directory.
pub fn safe_content_path(path: &str) -> bool {
  !path.is_empty()
    && !path.starts_with('/')
    && !path.contains('\\')
    && !path.contains(':')
    && !path.split('/').any(|part| part.is_empty() || part == "." || part == "..")
}

pub fn free_disk_mb(path: &std::path::Path) -> Option<u64> {
  let disks = sysinfo::Disks::new_with_refreshed_list();
  let mut best: Option<(&std::path::Path, u64)> = None;

  for disk in disks.list() {
    let mount = disk.mount_point();

    if path.starts_with(mount) {
      let distance = mount.as_os_str().len();

      if best.map_or(true, |(current, _)| distance > current.as_os_str().len()) {
        best = Some((mount, disk.available_space()));
      }
    }
  }

  best.map(|(_, bytes)| bytes / 1024 / 1024)
}

/// Keeps a single previous copy when a log grows past `max_bytes`.
pub fn rotate_log(path: &std::path::Path, max_bytes: u64) {
  let Ok(meta) = std::fs::metadata(path) else { return };

  if meta.len() <= max_bytes {
    return;
  }

  let backup = path.with_extension("log.1");
  let _ = std::fs::remove_file(&backup);
  let _ = std::fs::rename(path, backup);
}

/// Stores the game directory override. Empty path resets to the default.
pub fn set_game_dir(raw: Option<&str>) -> Result<PathBuf, String> {
  let mut config = read_launcher_config();

  let dir = match raw.map(str::trim).filter(|value| !value.is_empty()) {
    Some(value) => {
      let dir = expand_home(value);
      std::fs::create_dir_all(&dir)
        .map_err(|e| format!("{} {}: {e}", crate::tr!("Не удалось создать", "Failed to create"), dir.display()))?;
      config.game_dir = Some(dir.display().to_string());
      dir
    }
    None => {
      config.game_dir = None;
      launcher_dir()
    }
  };

  write_launcher_config(&config)?;
  Ok(dir)
}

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

/// Throttled progress reporter for one streamed download, mapping
/// `received/total` into the percentage window `[from, to]`.
///
/// Shared by reference: a retry closure and a background install can report to
/// their own sink without copying the reporter.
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

/// Downloads `url` into `path` through a `<name>.part` sibling, so a cancel
/// never leaves a truncated file in place.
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
