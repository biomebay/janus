//! Game process, the launch pipeline and the play button commands.

use super::catalog::{
  content_mods, enforce_client_mod, record_server_install, resolve_target, sync_content,
};
use super::install::{
  build_classpath, install_assets, install_authlib, install_client, install_libraries,
  install_loader, install_lock,
};
use crate::common::{get_game_dir, Job, Sink};
use crate::mojang::VersionManifest;
use crate::pack::ensure_pack_enabled;
use crate::retry::emit;
use crate::runtime::{LoaderProfile, RuntimePaths};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager};

/// Per-server virtual host in front of the proxy: Velocity `forced-hosts` maps
/// `<id>.play.fasberry.fun` to a backend; the launcher only teaches the game JVM
/// to resolve it (see `prepare_server_hosts`).
const SERVER_SUFFIX: &str = ".play.fasberry.fun";
/// Proxy address the game is routed to. Staging builds point it at the LAN
/// proxy (`PROXY_HOST`), prod keeps the public name.
fn proxy_host() -> &'static str {
  if crate::common::PROXY_HOST_OVERRIDE.is_empty() {
    "play.fasberry.fun"
  } else {
    crate::common::PROXY_HOST_OVERRIDE
  }
}

/// Free memory the launcher may hand to the JVM, in megabytes.
fn available_ram_mb() -> Option<u64> {
  let mut system = sysinfo::System::new();
  system.refresh_memory();

  let bytes = system.available_memory();
  (bytes > 0).then_some(bytes / 1024 / 1024)
}

/// Keeps `-Xmx` below what the machine can actually commit: a big heap on a
/// busy desktop makes the JVM die with "paging file is too small".
fn clamp_ram(ram_mb: u32) -> u32 {
  const RESERVE_MB: u64 = 1024;
  const FLOOR_MB: u64 = 2048;

  let Some(available) = available_ram_mb() else {
    return ram_mb;
  };

  let limit = available.saturating_sub(RESERVE_MB).max(FLOOR_MB) as u32;

  if ram_mb > limit {
    crate::diag::info(format!(
      "ram clamped: requested {ram_mb} MB, available {available} MB, using {limit} MB"
    ));
    limit
  } else {
    ram_mb
  }
}

/// Reads the tail of the game log and returns a user-facing reason when the JVM
/// died on something actionable (out of memory is by far the most common).
fn detect_launch_failure(log_path: &Path, from: u64) -> Option<String> {
  let raw = fs::read(log_path).ok()?;
  let start = usize::try_from(from).unwrap_or(0).min(raw.len());
  let section = &raw[start..];
  let tail = &section[section.len().saturating_sub(16 * 1024)..];
  let text = String::from_utf8_lossy(tail);

  if text.contains("insufficient memory") || text.contains("paging file is too small") {
    return Some(
      crate::tr!(
        "Игре не хватило памяти. Уменьшите RAM для игры в настройках (например, до 2048 МБ) или закройте лишние приложения.",
        "The game ran out of memory. Lower the game RAM in settings (for example to 2048 MB) or close other applications.",
      )
      .into(),
    );
  }

  if text.contains("UnsupportedClassVersionError")
    || text.contains("has been compiled by a more recent version")
  {
    return Some(
      crate::tr!(
        "Игре нужна Java 17 или новее. Укажите подходящий JDK в настройках лаунчера.",
        "The game needs Java 17 or newer. Set a matching JDK in the launcher settings.",
      )
      .into(),
    );
  }

  if text.contains("Unrecognized option") {
    return Some(
      crate::tr!(
        "Игра не запустилась: неверный аргумент JVM. Пришлите logs/game.log.",
        "The game failed to start: invalid JVM argument. Please send logs/game.log.",
      )
      .into(),
    );
  }

  None
}

fn pid_file(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("game.pid")
}

#[derive(Serialize, Deserialize)]
struct PidRecord {
  pid: u32,
  #[serde(default)]
  started_at: Option<String>,
}

/// Birth time of a live process, or `None` once it is gone. One refresh covers
/// both liveness and the PID-reuse guard; `game_status` is polled.
fn process_start_token(pid: u32) -> Option<String> {
  let mut system = sysinfo::System::new();

  system.refresh_processes(
    sysinfo::ProcessesToUpdate::Some(&[sysinfo::Pid::from_u32(pid)]),
    true,
  );

  system
    .process(sysinfo::Pid::from_u32(pid))
    .map(|process| process.start_time().to_string())
}

fn pid_alive(pid: u32) -> bool {
  process_start_token(pid).is_some()
}

/// Removes the pid file only when it still points at `pid`: a finished game
/// must not wipe the record of a newer instance.
fn clear_pid_file(pid: u32) {
  let game_dir = get_game_dir();

  if read_pid_record(&game_dir).map(|record| record.pid) == Some(pid) {
    let _ = fs::remove_file(pid_file(&game_dir));
  }
}

fn read_pid_record(game_dir: &Path) -> Option<PidRecord> {
  let raw = fs::read_to_string(pid_file(game_dir)).ok()?;

  if let Ok(record) = serde_json::from_str::<PidRecord>(&raw) {
    return Some(record);
  }

  // Legacy format: a bare pid.
  raw.trim().parse::<u32>().ok().map(|pid| PidRecord { pid, started_at: None })
}

pub(crate) fn running_pid() -> Option<u32> {
  let game_dir = get_game_dir();
  let record = read_pid_record(&game_dir)?;

  let Some(token) = process_start_token(record.pid) else {
    let _ = fs::remove_file(pid_file(&game_dir));
    return None;
  };

  if let Some(stored) = record.started_at {
    if token != stored {
      crate::diag::warn(format!("pid {} now belongs to another process, ignoring", record.pid));
      let _ = fs::remove_file(pid_file(&game_dir));
      return None;
    }
  }

  Some(record.pid)
}

fn terminate(pid: u32) {
  if cfg!(windows) {
    let mut command = std::process::Command::new("taskkill");
    crate::common::no_console(&mut command);
    let _ = command.args(["/PID", &pid.to_string(), "/F"]).status();
  } else {
    let _ = std::process::Command::new("kill").arg("-TERM").arg(pid.to_string()).status();
  }
}

#[tauri::command]
pub fn game_status() -> Option<u32> {
  running_pid()
}

#[tauri::command]
pub fn kill_game(app: AppHandle) -> Result<(), String> {
  // A launch may still be downloading/installing: cancel it as well, otherwise
  // the game starts right after the player pressed "Выйти из игры".
  Job::Play.request();

  let Some(pid) = running_pid() else {
    let _ = app.emit("game-exited", 0u32);
    return Ok(());
  };

  crate::diag::info(format!("stopping game pid={pid}"));
  terminate(pid);

  std::thread::spawn(move || {
    for _ in 0..30 {
      if !pid_alive(pid) {
        break;
      }
      std::thread::sleep(std::time::Duration::from_secs(1));
    }

    if pid_alive(pid) {
      crate::diag::warn(format!("game pid={pid} ignored TERM, killing"));
      if cfg!(windows) {
        let mut command = std::process::Command::new("taskkill");
        crate::common::no_console(&mut command);
        let _ = command.args(["/PID", &pid.to_string(), "/F"]).status();
      } else {
        let _ = std::process::Command::new("kill").arg("-KILL").arg(pid.to_string()).status();
      }

      std::thread::sleep(std::time::Duration::from_millis(300));
    }

    // Already gone: the UI must stop showing "Выйти из игры" even if it is
    // hidden in the tray, where timers are throttled.
    clear_pid_file(pid);
    let _ = app.emit("game-exited", pid);
  });

  Ok(())
}

/// Guards the whole download-and-launch pipeline, released when `play_action`
/// returns (after that the game is tracked by the pid file).
static LAUNCHING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

struct LaunchGuard;

impl Drop for LaunchGuard {
  fn drop(&mut self) {
    LAUNCHING.store(false, Ordering::SeqCst);
  }
}

fn begin_launch() -> Result<LaunchGuard, String> {
  if LAUNCHING.swap(true, Ordering::SeqCst) {
    return Err(crate::tr!("Запуск уже идёт", "A launch is already in progress").into());
  }

  Ok(LaunchGuard)
}

fn ensure_single_instance(game_dir: &Path) -> Result<(), String> {
  if let Some(pid) = running_pid() {
    return Err(format!("{} (pid {pid})", crate::tr!("Игра уже запущена", "The game is already running")));
  }

  let _ = fs::remove_file(pid_file(game_dir));
  Ok(())
}

#[tauri::command]
pub async fn cancel_play() -> Result<(), String> {
  Job::Play.request();
  Ok(())
}

/// Whether `play_action` is still installing/launching. The webview can reload
/// independently of the Rust process, so the UI asks instead of guessing.
#[tauri::command]
pub fn play_state() -> bool {
  LAUNCHING.load(Ordering::SeqCst)
}

/// Removes the generated hosts file on every exit path. The JVM reads it at
/// startup; the successful path disarms the guard and schedules the removal,
/// so a failed or cancelled launch cannot leave the join ticket in `logs/`.
struct HostsGuard(Option<PathBuf>);

impl HostsGuard {
  fn disarm(&mut self) -> Option<PathBuf> {
    self.0.take()
  }
}

impl Drop for HostsGuard {
  fn drop(&mut self) {
    if let Some(path) = self.0.take() {
      let _ = fs::remove_file(path);
    }
  }
}

#[allow(clippy::too_many_arguments)]
fn launch_game(
  app: &AppHandle,
  game_dir: &Path,
  paths: &RuntimePaths,
  manifest: &VersionManifest,
  loader: Option<&LoaderProfile>,
  java: &Path,
  mods: &[PathBuf],
  nickname: &str,
  ram_mb: u32,
  server: Option<&str>,
  ticket: &str,
  authlib: &Path,
  game: &crate::auth::GameSession,
  attest_url: &str,
  attest_token: &str,
) -> Result<(), String> {
  crate::diag::info("stage: launch");
  crate::common::rotate_log(&game_dir.join("logs").join("game.log"), 20 * 1024 * 1024);
  emit(app, crate::tr!("Запуск…", "Launching…"), 100.0);

  // Pass the classpath as one argument: an `@argfile` splits on whitespace and
  // breaks on macOS, where the game directory lives under "Application Support".
  let classpath = build_classpath(game_dir, paths, manifest, loader)?;

  let mut version_command = std::process::Command::new(java);
  crate::common::no_console(&mut version_command);
  let version = version_command
    .arg("-version")
    .output()
    .map_err(|e| format!("{} ({}). {}: {e}", crate::tr!("Java не найдена", "Java not found"), java.display(), crate::tr!("Установите JDK или укажите путь в настройках", "Install a JDK or set the path in settings")))?;

  let version_line = String::from_utf8_lossy(&version.stderr)
    .lines()
    .next()
    .unwrap_or(crate::tr!("java (версия неизвестна)", "java (unknown version)"))
    .to_string();

  crate::diag::info(format!("java: {version_line}"));

  let mut command = std::process::Command::new(java);
  crate::common::no_console(&mut command);
  command
    .current_dir(game_dir)
    .env("BIOMEBAY_ATTEST_URL", attest_url)
    .env("BIOMEBAY_ATTEST_TOKEN", attest_token)
    .arg(format!("-Xmx{ram_mb}m"))
    .arg(format!("-Djava.library.path={}", paths.natives.display()))
    .arg("-Djava.net.preferIPv4Stack=true")
    // Read by the client mod: it prints "Biomebay v<version> · <date>" on the HUD.
    .arg(format!("-Dlauncher.version={}", app.package_info().version))
    .arg(format!(
      "-Dlauncher.build={}",
      option_env!("BUILD_DATE").unwrap_or("")
    ))
    // Rewrites the session server (join/hasJoined) to our API.
    .arg(format!(
      "-javaagent:{}={}/yggdrasil",
      authlib.display(),
      crate::auth::api_base()
    ));

  // macOS requires the game on the first thread of the process.
  if cfg!(target_os = "macos") {
    command.arg("-XstartOnFirstThread");
  }

  // Fabric auto-scans `mods/`; versioned content lives outside it and is
  // loaded explicitly, so two client versions never see each other's mods.
  if !mods.is_empty() {
    let separator = if cfg!(windows) { ";" } else { ":" };
    let list = mods
      .iter()
      .map(|path| path.to_string_lossy().replace("\\\\?\\", ""))
      .collect::<Vec<_>>()
      .join(separator);

    command.arg(format!("-Dfabric.addMods={list}"));
    crate::diag::info(format!("mods: {} jar(s) for this launch", mods.len()));
  }

  let (target, mut hosts_file) = {
    let (hosts, host) = prepare_server_hosts(game_dir, server, ticket)?;

    // A wildcard record (`*.play.example`) makes the ticket host resolve on its
    // own; only then is the JVM hosts file omitted, which restores normal DNS
    // for skins and mods.
    if let Some(path) = hosts.as_deref() {
      command.arg(format!("-Djdk.net.hosts.file={}", path.display()));
    }

    (format!("{host}:25565"), HostsGuard(hosts))
  };

  // These are game arguments and must come after the main class: passing them
  // to the JVM fails with "Unrecognized option".
  let mut game_args: Vec<String> = vec![
    "--username".into(),
    nickname.into(),
    "--version".into(),
    manifest.id.clone(),
    "--gameDir".into(),
    ".".into(),
    "--assetsDir".into(),
    "assets".into(),
    "--assetIndex".into(),
    manifest.asset_index.id.clone(),
    "--uuid".into(),
    game.uuid.clone(),
    "--accessToken".into(),
    game.access_token.clone(),
    "--userType".into(),
    "legacy".into(),
  ];

  if let Some((width, height)) = game_window_size(app) {
    game_args.extend(["--width".into(), width.to_string(), "--height".into(), height.to_string()]);
  }

  game_args.extend(["--quickPlayMultiplayer".into(), target.clone()]);

  command
    .arg("-cp")
    .arg(&classpath)
    .arg(loader.map(|profile| profile.main_class.as_str()).unwrap_or("net.minecraft.client.main.Main"))
    .args(game_args)
    // Detach stdio into a file: with pipes the game dies from SIGPIPE once the
    // launcher window is closed, because nobody reads the other end anymore.
    .stdout(Stdio::from(
      std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(game_dir.join("logs").join("game.log"))
        .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось открыть game.log", "Failed to open game.log")))?,
    ))
    .stderr(Stdio::from(
      std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(game_dir.join("logs").join("game.log"))
        .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось открыть game.log", "Failed to open game.log")))?,
    ));

  crate::diag::info(format!("launch cmd: {:?}", masked_args(&command)));

  // Remember where this launch starts in the log: the file is appended to, and
  // a stale "insufficient memory" line from the previous session must not be
  // reported for this one.
  let log_path = game_dir.join("logs").join("game.log");
  let log_start = fs::metadata(&log_path).map(|meta| meta.len()).unwrap_or(0);

  let mut child = command
    .spawn()
    .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось запустить игру (нужен Java 17+ в PATH)", "Failed to start the game (Java 17+ is required)")))?;

  // The player may have cancelled while the pipeline was still running.
  if Job::Play.cancelled() {
    let _ = child.kill();
    let _ = child.wait();
    return Err(crate::tr!("Запуск отменён", "Launch cancelled").into());
  }

  let pid = child.id();
  if let Some(parent) = pid_file(game_dir).parent() {
    let _ = fs::create_dir_all(parent);
  }
  let record = PidRecord { pid, started_at: process_start_token(pid) };
  fs::write(pid_file(game_dir), serde_json::to_string(&record).map_err(|e| e.to_string())?)
    .map_err(|e| e.to_string())?;
  crate::diag::info(format!("game pid={pid}"));

  // The hosts file carries the join ticket in the host name; the JVM has read
  // it by now, so it must not stay on disk for whoever opens logs/.
  if let Some(path) = hosts_file.disarm() {
    std::thread::spawn(move || {
      std::thread::sleep(std::time::Duration::from_secs(15));
      let _ = fs::remove_file(path);
    });
  }

  let _ = app.emit("game-started", pid);

  // Turn the most common startup failures into a readable message instead of a
  // silent "exit status 1".
  //
  // Watch the process for as long as the launcher lives: when the game stops on
  // its own (or from the tray) the UI gets an event, no polling required.
  let app_handle = app.clone();

  std::thread::spawn(move || {
    let status = child.wait();
    crate::commands::attest::stop();

    match &status {
      Ok(status) if status.success() => crate::diag::info("game exited normally"),
      Ok(status) => crate::diag::error(format!("game exited with status {status}")),
      Err(error) => crate::diag::error(format!("game wait failed: {error}")),
    }

    // A clean exit cannot be explained by a JVM startup error.
    if !matches!(&status, Ok(status) if status.success()) {
      if let Some(reason) = detect_launch_failure(&log_path, log_start) {
        crate::diag::error(format!("game failed: {reason}"));
        let _ = app_handle.emit("game-failed", reason);
      }
    }

    clear_pid_file(pid);
    let _ = app_handle.emit("game-exited", pid);
  });

  Ok(())
}

/// Server ids come from the launcher API; keep them to a safe charset because
/// they end up in a hosts file line.
pub(crate) fn valid_server_id(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 32
    && value.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
}

/// Launch arguments with credentials redacted: the access token is valid for a
/// day and the log is a plain file the user may share or sync.
pub(super) fn masked_args(command: &std::process::Command) -> Vec<String> {
  let mut redact = false;

  command
    .get_args()
    .map(|arg| {
      let text = arg.to_string_lossy();

      if redact {
        redact = false;
        return "***".to_string();
      }

      if text == "--accessToken"
        || text == "--clientToken"
        || text == "--quickPlayMultiplayer"
      {
        redact = true;
        return text.to_string();
      }

      for flag in ["--accessToken=", "--clientToken="] {
        if text.starts_with(flag) {
          return format!("{flag}***");
        }
      }

      text.to_string()
    })
    .collect()
}

/// Host name of the configured API base url (`https://host:port/path` -> `host`).
pub(super) fn api_host_from(base: &str) -> Option<String> {
  let without_scheme = base.split("://").nth(1).unwrap_or(base);
  let authority = without_scheme.split('/').next().unwrap_or(without_scheme);
  let host = authority
    .rsplit_once(':')
    .map(|(host, _)| host)
    .filter(|host| !host.is_empty())
    .unwrap_or(authority)
    .to_string();

  (!host.is_empty()).then_some(host)
}

/// IPv4 of `host:port`, or `None` when it does not resolve.
fn resolve_ipv4(host: &str, port: u16) -> Option<String> {
  use std::net::ToSocketAddrs;

  (host, port)
    .to_socket_addrs()
    .ok()?
    .find(|addr| addr.is_ipv4())
    .map(|addr| addr.ip().to_string())
}

/// Host of the configured API base url, resolved to IPv4 for the hosts file.
fn api_host_entry() -> Option<(String, String)> {
  let host = api_host_from(&crate::auth::api_base())?;
  let ip = resolve_ipv4(&host, 443)?;

  Some((host, ip))
}

/// Hosts the game needs besides the ticket and API hosts. `jdk.net.hosts.file`
/// replaces DNS for the whole JVM, so a texture CDN the skins still point at
/// must be listed or every skin download fails with UnknownHostException.
const GAME_HOSTS: &[&str] = &["textures.minecraft.net"];

fn proxy_ipv4() -> Option<String> {
  use std::net::ToSocketAddrs;

  (proxy_host(), 25565)
    .to_socket_addrs()
    .ok()?
    .find(|addr| addr.is_ipv4())
    .map(|addr| addr.ip().to_string())
}

/// Writes a hosts file mapping the ticket host to the proxy, so the game can
/// connect to the virtual host without extra DNS records. The gate plugin reads
/// the ticket back from the address in the handshake.
fn prepare_server_hosts(
  game_dir: &Path,
  server: Option<&str>,
  ticket: &str,
) -> Result<(Option<PathBuf>, String), String> {
  if !valid_ticket(ticket) {
    return Err(crate::tr!("Пропуск на вход повреждён", "Join ticket is malformed").to_string());
  }

  let host = ticket_host(server, ticket);

  // Wildcard DNS for the ticket hosts means the game can resolve them itself;
  // replacing the hosts file would only break every other name.
  if resolve_ipv4(&host, 25565).is_some() {
    crate::diag::info(format!("server target {host} resolves, no hosts file"));

    return Ok((None, host));
  }

  let ip = proxy_ipv4().ok_or_else(|| {
    format!("{} {}", crate::tr!("Не удалось разрешить", "Failed to resolve"), proxy_host())
  })?;
  let path = game_dir.join("logs").join("hosts");

  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  // `jdk.net.hosts.file` replaces the system hosts file for the whole JVM: any
  // name missing from it fails to resolve, DNS is not consulted. So every host
  // the game needs has to be listed, including the auth API that
  // authlib-injector talks to at startup.
  let mut lines = vec![format!("{ip} {host}")];

  for host in GAME_HOSTS {
    match resolve_ipv4(host, 443) {
      Some(ip) => {
        lines.push(format!("{ip} {host}"));
        crate::diag::info(format!("game host {host} -> {ip}"));
      }
      None => crate::diag::warn(format!("{} {host}", crate::tr!("Не удалось разрешить", "Failed to resolve"))),
    }
  }

  if let Some((api_host, api_ip)) = api_host_entry() {
    if api_host != proxy_host() {
      lines.push(format!("{api_ip} {api_host}"));
      crate::diag::info(format!("auth api {api_host} -> {api_ip}"));
    }
  } else {
    crate::diag::warn(format!(
      "{} {}",
      crate::tr!("Не удалось разрешить API авторизации", "Failed to resolve the auth API"),
      crate::auth::api_base()
    ));
  }

  fs::write(&path, lines.join("\n") + "\n").map_err(|e| e.to_string())?;
  crate::diag::info(format!("server target {host} -> {ip}"));
  Ok((Some(path), host))
}

/// `<id>.<ticket>.play.fasberry.fun`, the shape the gate plugin parses back.
pub(super) fn ticket_host(server: Option<&str>, ticket: &str) -> String {
  match server {
    Some(id) => format!("{id}.{ticket}{SERVER_SUFFIX}"),
    None => format!("{ticket}{SERVER_SUFFIX}"),
  }
}

/// The API issues base32 (lower case, no padding); anything else is a bug.
pub(super) fn valid_ticket(value: &str) -> bool {
  value.len() == 52
    && value
      .bytes()
      .all(|b| b.is_ascii_lowercase() || (b'2'..=b'7').contains(&b))
}

/// Game window size: the monitor work area minus window decorations, so the
/// client opens wide instead of exclusive fullscreen.
fn game_window_size(app: &AppHandle) -> Option<(u32, u32)> {
  let monitor = app
    .get_webview_window("main")
    .and_then(|window| window.current_monitor().ok().flatten())
    .or_else(|| app.primary_monitor().ok().flatten())?;
  let scale = monitor.scale_factor();
  let area = monitor.work_area();

  let width = (f64::from(area.size.width) / scale).round() as u32;
  let height = (f64::from(area.size.height) / scale).round() as u32;

  Some((width.saturating_sub(24).max(640), height.saturating_sub(48).max(480)))
}

#[tauri::command]
pub async fn play_action(app: AppHandle, nickname: String, ram_mb: Option<u32>, server: Option<String>) -> Result<(), String> {
  // One launch at a time: the pid file appears only after the JVM starts, so a
  // double click would otherwise run two installers over the same files.
  let _launch = begin_launch()?;

  Job::Play.reset();
  let ram_mb = clamp_ram(ram_mb.unwrap_or(4096).clamp(1024, 16 * 1024));

  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| valid_server_id(value));

  crate::diag::info(format!(
    "play_action start: nickname={nickname} ram={ram_mb} server={}",
    server.as_deref().unwrap_or("auto")
  ));

  match run_play(&app, &nickname, ram_mb, server.as_deref()).await {
    Ok(()) => Ok(()),
    Err(_) if Job::Play.cancelled() => {
      // Stopping is a user action, not a failure: no error line in the log and
      // no "see the log" suffix, the UI shows a neutral notice instead.
      crate::diag::info("play_action cancelled by the player");
      Err(crate::common::cancelled_error())
    }
    Err(error) => {
      crate::diag::error(format!("play_action failed: {error}"));
      Err(format!("{error}\n{}: {}", crate::tr!("Лог", "Log"), crate::diag::path_display()))
    }
  }
}

async fn run_play(app: &AppHandle, nickname: &str, ram_mb: u32, server: Option<&str>) -> Result<(), String> {
  let job = Job::Play;
  let game_dir = get_game_dir();
  ensure_single_instance(&game_dir)?;

  // A background install may hold the install lock for minutes. The player's
  // launch wins: the prefetch stops at its next cancel check instead of the
  // Play button waiting for it to finish.
  Job::Prefetch.request();

  emit(app, crate::tr!("Подготовка…", "Preparing…"), 0.0);
  fs::create_dir_all(&game_dir).map_err(|e| e.to_string())?;

  let target = resolve_target(app, &game_dir, server).await?;
  let runtime = &target.runtime;
  let server = Some(target.server.as_str());
  let paths = RuntimePaths::new(&game_dir, runtime);

  crate::diag::info(format!(
    "play: server={} runtime={} ({}, java {})",
    target.server,
    runtime.key(),
    runtime.loader,
    runtime.java_major
  ));
  emit(app, format!("{} {}", crate::tr!("Клиент", "Client"), runtime.minecraft), 1.0);

  let sink = Sink::Event("download-progress");

  // The background prefetch may still be writing the same files.
  let (manifest, loader, java, mods) = {
    let _install = install_lock().lock().await;

    let manifest = install_client(app, &game_dir, runtime, &paths, job, &sink, 2.0, 12.0).await?;
    let loader = install_loader(app, &game_dir, runtime, &paths, job, &sink, 12.0, 16.0).await?;
    install_libraries(app, &game_dir, &manifest, &paths, job, &sink, 16.0, 32.0).await?;

    emit(app, format!("Java {}", runtime.java_major), 33.0);
    let java = crate::java::ensure_jre(app, &game_dir, runtime.java_major, 33.0, 36.0, job, &sink).await?;

    let content = sync_content(app, &game_dir, server, &target.runtime.minecraft, job, &sink, 36.0, 40.0).await?;
    install_assets(app, &game_dir, &manifest, job, &sink, 40.0, 88.0).await?;
    enforce_client_mod(&game_dir, &target, &content)?;

    emit(app, crate::tr!("Финальная настройка…", "Final setup…"), 92.0);
    ensure_pack_enabled(server).map_err(|e| format!("{}: {e}", crate::tr!("Ресурс-пак", "Resource pack")))?;
    if let Err(error) = crate::pack::adopt_synced_pack(app, server).await {
      crate::diag::warn(format!("pack meta: {error}"));
    }
    record_server_install(&game_dir, &target, &content);

    let mods: Vec<PathBuf> = content_mods(&content, &target.server, &target.runtime.minecraft)
      .iter()
      .map(|file| game_dir.join(&file.path))
      .collect();

    (manifest, loader, java, mods)
  };

  let authlib = install_authlib(app, &game_dir, job).await?;

  // The proxy only accepts logins that carry a ticket issued to this account,
  // so the launch must not start without one.
  let ticket = crate::auth::request_join_ticket(server, nickname).await?;

  // The game authenticates the session against our Yggdrasil, so the proxy can
  // verify it instead of trusting the nickname.
  let game = crate::auth::request_game_session().await?;

  let (attest_url, attest_token) = crate::commands::attest::start(nickname, server)?;

  let result = launch_game(
    app,
    &game_dir,
    &paths,
    &manifest,
    loader.as_ref(),
    &java,
    &mods,
    nickname,
    ram_mb,
    server,
    &ticket,
    &authlib,
    &game,
    &attest_url,
    &attest_token,
  );

  if result.is_err() {
    crate::commands::attest::stop();
  }

  result
}
