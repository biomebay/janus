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

/// Per-server virtual host in front of the proxy.
const SERVER_SUFFIX: &str = ".play.biomebay.gg";

/// G1GC tuning set for Minecraft clients (Java 17/21): lower pause spikes
/// than the default collector while staying conservative for 2-4 GB heaps.
const OPTIMIZED_JVM_FLAGS: &[&str] = &[
  "-XX:+UseG1GC",
  "-XX:+ParallelRefProcEnabled",
  "-XX:MaxGCPauseMillis=200",
  "-XX:+UnlockExperimentalVMOptions",
  "-XX:+DisableExplicitGC",
  "-XX:G1NewSizePercent=30",
  "-XX:G1MaxNewSizePercent=40",
  "-XX:G1HeapRegionSize=8M",
  "-XX:G1ReservePercent=20",
  "-XX:G1HeapWastePercent=5",
  "-XX:G1MixedGCCountTarget=4",
  "-XX:InitiatingHeapOccupancyPercent=15",
  "-XX:G1MixedGCLiveThresholdPercent=90",
  "-XX:G1RSetUpdatingPauseTimePercent=5",
  "-XX:SurvivorRatio=32",
  "-XX:+PerfDisableSharedMem",
  "-XX:MaxTenuringThreshold=1",
];
/// Proxy hostname; staging builds override `PROXY_HOST`.
fn proxy_host() -> &'static str {
  if crate::common::PROXY_HOST_OVERRIDE.is_empty() {
    "play.biomebay.gg"
  } else {
    crate::common::PROXY_HOST_OVERRIDE
  }
}

fn memory_mb() -> Option<(u64, u64)> {
  let mut system = sysinfo::System::new();
  system.refresh_memory();

  let total = system.total_memory() / 1024 / 1024;
  let available = system.available_memory() / 1024 / 1024;
  (total > 0).then_some((available, total))
}

/// Caps `-Xmx` by available RAM and 75% of total to avoid paging/out-of-memory deaths.
fn clamp_ram(ram_mb: u32) -> u32 {
  const RESERVE_MB: u64 = 1024;
  const FLOOR_MB: u64 = 2048;

  let Some((available, total)) = memory_mb() else {
    return ram_mb;
  };

  let available_limit = available.saturating_sub(RESERVE_MB).max(FLOOR_MB);
  let total_limit = (total * 3 / 4).max(FLOOR_MB);
  let limit = available_limit.min(total_limit) as u32;

  if ram_mb > limit {
    crate::diag::info(format!(
      "ram clamped: requested {ram_mb} MB, available {available} MB, total {total} MB, using {limit} MB"
    ));
    limit
  } else {
    ram_mb
  }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum LaunchFailureKind {
  OutOfMemory,
  JavaVersion,
  ModConflict,
  CorruptFiles,
  JvmOption,
  AuthSession,
  Crash,
}

impl LaunchFailureKind {
  fn message(self) -> String {
    match self {
      Self::OutOfMemory => crate::tr!(
        "Игре не хватило памяти. Уменьшите RAM для игры в настройках (например, до 2048 МБ), закройте лишние приложения и запустите снова.",
        "The game ran out of memory. Lower the game RAM in settings (for example to 2048 MB), close other applications and try again.",
      ),
      Self::JavaVersion => crate::tr!(
        "Игре не подходит установленная Java. Перезапустите игру - лаунчер подберёт нужный JRE; если не поможет, откройте Настройки -> Обслуживание -> «Проверить и восстановить».",
        "The installed Java does not match the game. Restart the game - the launcher will pick the right JRE; if that fails, open Settings -> Maintenance -> Check and repair.",
      ),
      Self::ModConflict => crate::tr!(
        "Конфликт или повреждение модов. Откройте Настройки -> Обслуживание -> «Проверить и восстановить» для этого сервера.",
        "Mod conflict or corruption. Open Settings -> Maintenance -> Check and repair for this server.",
      ),
      Self::CorruptFiles => crate::tr!(
        "Файлы клиента или модов повреждены. Откройте Настройки -> Обслуживание -> «Проверить и восстановить».",
        "Client or mod files are corrupted. Open Settings -> Maintenance -> Check and repair.",
      ),
      Self::JvmOption => crate::tr!(
        "Игра не запустилась: неверный аргумент JVM. Экспортируйте диагностику в Настройках -> Обслуживание и приложите её к обращению.",
        "The game failed to start: invalid JVM argument. Export diagnostics in Settings -> Maintenance and attach it to a report.",
      ),
      Self::AuthSession => crate::tr!(
        "Игра не смогла подтвердить сессию. Проверьте вход в лаунчер и интернет; при необходимости войдите заново.",
        "The game could not verify the session. Check your launcher sign-in and connection; sign in again if needed.",
      ),
      Self::Crash => crate::tr!(
        "Игра аварийно завершилась. Экспортируйте диагностику в Настройках -> Обслуживание и приложите её к обращению.",
        "The game crashed. Export diagnostics in Settings -> Maintenance and attach it to a report.",
      ),
    }
    .to_string()
  }
}

pub(super) fn classify_launch_failure(text: &str) -> Option<LaunchFailureKind> {
  let lower = text.to_ascii_lowercase();
  let any = |patterns: &[&str]| patterns.iter().any(|pattern| lower.contains(pattern));

  if any(&[
    "outofmemoryerror",
    "insufficient memory",
    "paging file is too small",
    "could not reserve enough space for object heap",
    "cannot allocate memory",
    "native memory allocation",
    "there is insufficient memory for the java runtime",
  ]) {
    return Some(LaunchFailureKind::OutOfMemory);
  }

  if any(&[
    "unsupportedclassversionerror",
    "compiled by a more recent version",
    "class file version",
    "java.lang.classformaterror",
  ]) {
    return Some(LaunchFailureKind::JavaVersion);
  }

  if any(&[
    "duplicatemodsfoundexception",
    "modresolutionexception",
    "mod resolution",
    "incompatible mod",
    "mixinapplyerror",
    "mixintransformererror",
    "mixin transformation",
    "invalidmixin",
    "invalid mixin",
    "mixin config",
    "mixins apply",
    "requires mod",
    "breaks mod",
    "conflicting mod",
  ]) {
    return Some(LaunchFailureKind::ModConflict);
  }

  if any(&[
    "invalid or corrupt jarfile",
    "zipexception",
    "could not find or load main class",
    "noclassdeffounderror",
    "classnotfoundexception",
    "error loading class",
    "failed to load mod",
    "corrupted",
    "error reading",
  ]) {
    return Some(LaunchFailureKind::CorruptFiles);
  }

  if any(&[
    "unrecognized option",
    "unrecognized vm option",
    "could not create the java virtual machine",
    "error: could not find or load main class net.fabricmc",
  ]) {
    return Some(LaunchFailureKind::JvmOption);
  }

  if any(&[
    "failed to verify username",
    "invalid session",
    "authentication servers are down",
    "failed to login",
    "failed to authenticate",
    "authlib",
    "yggdrasil",
    "attestation failed",
    "join ticket",
  ]) {
    return Some(LaunchFailureKind::AuthSession);
  }

  None
}

/// Maps common JVM startup failures from the game log to a user-facing message.
fn detect_launch_failure(log_path: &Path, from: u64, exit_code: Option<i32>) -> Option<String> {
  let raw = fs::read(log_path).ok();
  let text = raw.as_deref().map(|raw| {
    let start = usize::try_from(from).unwrap_or(0).min(raw.len());
    let section = &raw[start..];
    let tail = &section[section.len().saturating_sub(32 * 1024)..];
    String::from_utf8_lossy(tail).into_owned()
  });

  if let Some(kind) = text
    .as_deref()
    .and_then(classify_launch_failure)
  {
    return Some(kind.message());
  }

  // The log often ends with a mod list or a short stack trace, so only a real
  // non-zero exit code gets the generic crash message.
  if exit_code.is_some_and(|code| code != 0) {
    return Some(LaunchFailureKind::Crash.message());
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

/// Process start token used to detect PID reuse.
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

/// Removes the pid file only when it still points at `pid`.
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

/// PID the launcher itself asked to stop; its non-zero exit must not be toasted as a crash.
static STOPPING_PID: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);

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
  // Also cancel an in-flight install so the game does not start after "Exit".
  Job::Play.request();

  let Some(pid) = running_pid() else {
    let _ = app.emit("game-exited", 0u32);
    crate::rebuild_tray_menu(&app);
    return Ok(());
  };

  crate::diag::info(format!("stopping game pid={pid}"));
  STOPPING_PID.store(pid, Ordering::SeqCst);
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

    // Hidden tray windows throttle timers, so update the UI immediately.
    clear_pid_file(pid);
    let _ = app.emit("game-exited", pid);
    crate::rebuild_tray_menu(&app);
  });

  Ok(())
}

/// Holds the launch lock until `play_action` returns; the pid file takes over after.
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

/// Whether `play_action` is still running (survives webview reloads).
#[tauri::command]
pub fn play_state() -> bool {
  LAUNCHING.load(Ordering::SeqCst)
}

/// Removes the generated hosts file on every exit path so the ticket never stays in `logs/`.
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
  session_id: &str,
) -> Result<(), String> {
  crate::diag::info("stage: launch");
  let server_dir = crate::common::layout_server(server);
  let server_game = crate::common::server_game_dir(game_dir, server_dir);
  let game_logs = server_game.join("logs");
  fs::create_dir_all(&game_logs).map_err(|e| e.to_string())?;
  let log_path = game_logs.join("game.log");
  crate::common::rotate_log(&log_path, 20 * 1024 * 1024);
  emit(app, crate::tr!("Запуск…", "Launching…"), 100.0);

  // Pass the classpath as one argument; `@argfile` splits paths with spaces.
  let classpath = build_classpath(game_dir, paths, manifest, loader)?;

  let mut version_command = std::process::Command::new(java);
  crate::common::no_console(&mut version_command);
  crate::common::clear_java_env(&mut version_command);
  let version = version_command
    .arg("-version")
    .output()
    .map_err(|e| format!("{} ({}). {}: {e}", crate::tr!("Java не найдена", "Java not found"), java.display(), crate::tr!("Лаунчер не смог найти или установить Java", "The launcher could not find or install Java")))?;

  let version_line = String::from_utf8_lossy(&version.stderr)
    .lines()
    .next()
    .unwrap_or(crate::tr!("java (версия неизвестна)", "java (unknown version)"))
    .to_string();

  crate::diag::info(format!("java: {version_line}"));

  let fps_diagnostics =
    super::profile::fps_diagnostics_enabled(&crate::common::server_state_dir(game_dir, server_dir));

  let mut command = std::process::Command::new(java);
  crate::common::no_console(&mut command);
  crate::common::clear_java_env(&mut command);
  command
    .current_dir(&server_game)
    .env("BIOMEBAY_AUTOJOIN", "1")
    .env("BIOMEBAY_ATTEST_URL", attest_url)
    .env("BIOMEBAY_ATTEST_TOKEN", attest_token)
    .env("BIOMEBAY_SESSION_ID", session_id)
    .args(OPTIMIZED_JVM_FLAGS)
    .arg(format!("-Xmx{ram_mb}m"))
    .arg(format!("-Djava.library.path={}", paths.natives.display()))
    .arg("-Djava.net.preferIPv4Stack=true")
    .arg(format!("-Dlauncher.version={}", app.package_info().version))
    .arg(format!(
      "-Dlauncher.build={}",
      option_env!("BUILD_DATE").unwrap_or("")
    ))
    .arg(format!(
      "-javaagent:{}={}/yggdrasil",
      authlib.display(),
      crate::auth::api_base()
    ));

  if fps_diagnostics {
    command.env("BIOMEBAY_FPS_DIAGNOSTICS", "1");
  }

  if cfg!(target_os = "macos") {
    command.arg("-XstartOnFirstThread");
  }

  // Versioned content lives outside auto-scanned `mods/` to avoid mixing client versions.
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

  let mut hosts_file = {
    let (hosts, _host) = prepare_server_hosts(game_dir, server, ticket)?;

    // Skip the hosts file when wildcard DNS resolves ticket hosts itself.
    if let Some(path) = hosts.as_deref() {
      command.arg(format!("-Djdk.net.hosts.file={}", path.display()));
    }

    HostsGuard(hosts)
  };

  // Game arguments must follow the main class; JVM options fail with them.
  let mut game_args: Vec<String> = vec![
    "--username".into(),
    nickname.into(),
    "--version".into(),
    manifest.id.clone(),
    "--gameDir".into(),
    server_game.to_string_lossy().into_owned(),
    "--assetsDir".into(),
    crate::common::shared_assets_dir(game_dir).to_string_lossy().into_owned(),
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

  command
    .arg("-cp")
    .arg(&classpath)
    .arg(loader.map(|profile| profile.main_class.as_str()).unwrap_or("net.minecraft.client.main.Main"))
    .args(game_args)
    // Detach stdio to a file; pipes cause SIGPIPE when the launcher closes.
    .stdout(Stdio::from(
      std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось открыть game.log", "Failed to open game.log")))?,
    ))
    .stderr(Stdio::from(
      std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось открыть game.log", "Failed to open game.log")))?,
    ));

  crate::diag::info(format!("launch cmd: {:?}", masked_args(&command)));

  // Remember the log offset so stale errors from a previous session are ignored.
  let log_start = fs::metadata(&log_path).map(|meta| meta.len()).unwrap_or(0);

  let mut child = command
    .spawn()
    .map_err(|e| format!("{}: {e}", crate::tr!("Не удалось запустить игру", "Failed to start the game")))?;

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

  // Keep the hosts file for the whole game session: Java needs it while the
  // client is still loading resources (which can take longer than a fixed
  // timeout), and remove it when the JVM exits.
  let hosts_cleanup = hosts_file.disarm();

  let _ = app.emit("game-started", pid);
  crate::rebuild_tray_menu(app);

  let app_handle = app.clone();

  std::thread::spawn(move || {
    let status = child.wait();
    if let Some(path) = hosts_cleanup {
      let _ = fs::remove_file(path);
    }
    crate::commands::attest::stop();
    let stopped_by_launcher =
      STOPPING_PID.compare_exchange(pid, 0, Ordering::SeqCst, Ordering::SeqCst).is_ok();

    match &status {
      _ if stopped_by_launcher => crate::diag::info("game stopped by launcher"),
      Ok(status) if status.success() => crate::diag::info("game exited normally"),
      Ok(status) => crate::diag::error(format!("game exited with status {status}")),
      Err(error) => crate::diag::error(format!("game wait failed: {error}")),
    }

    if !stopped_by_launcher && !matches!(&status, Ok(status) if status.success()) {
      let exit_code = status.as_ref().ok().and_then(|status| status.code());
      if let Some(reason) = detect_launch_failure(&log_path, log_start, exit_code) {
        crate::diag::error(format!("game failed: {reason}"));
        let _ = app_handle.emit("game-failed", reason);
      }
    }

    clear_pid_file(pid);
    let _ = app_handle.emit("game-exited", pid);
    crate::rebuild_tray_menu(&app_handle);
  });

  Ok(())
}

/// Restricted charset: server ids end up in a hosts file line.
pub(crate) fn valid_server_id(value: &str) -> bool {
  crate::common::valid_server_id(value)
}

/// Redacts credentials from logged launch arguments.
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

      if text == "--username"
        || text == "--accessToken"
        || text == "--clientToken"
        || text == "--quickPlayMultiplayer"
      {
        redact = true;
        return text.to_string();
      }

      for flag in ["--username=", "--accessToken=", "--clientToken="] {
        if text.starts_with(flag) {
          return format!("{flag}***");
        }
      }

      text.to_string()
    })
    .collect()
}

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

fn resolve_ipv4(host: &str, port: u16) -> Option<String> {
  use std::net::ToSocketAddrs;

  (host, port)
    .to_socket_addrs()
    .ok()?
    .find(|addr| addr.is_ipv4())
    .map(|addr| addr.ip().to_string())
}

fn api_host_entry() -> Option<(String, String)> {
  let host = api_host_from(&crate::auth::api_base())?;
  let ip = resolve_ipv4(&host, 443)?;

  Some((host, ip))
}

/// Extra hosts the game needs; `jdk.net.hosts.file` replaces DNS for the whole JVM.
const GAME_HOSTS: &[&str] = &["textures.minecraft.net"];

pub(super) fn proxy_ipv4() -> Option<String> {
  use std::net::ToSocketAddrs;

  (proxy_host(), 25565)
    .to_socket_addrs()
    .ok()?
    .find(|addr| addr.is_ipv4())
    .map(|addr| addr.ip().to_string())
}

/// Maps the ticket host to the proxy; the gate reads the ticket from the handshake.
fn prepare_server_hosts(
  game_dir: &Path,
  server: Option<&str>,
  ticket: &str,
) -> Result<(Option<PathBuf>, String), String> {
  if !valid_ticket(ticket) {
    return Err(crate::tr!("Пропуск на вход повреждён", "Join ticket is malformed").to_string());
  }

  let host = ticket_host(server, ticket);
  let target_label = server.filter(|id| valid_server_id(id)).unwrap_or("default");

  if resolve_ipv4(&host, 25565).is_some() {
    crate::diag::info(format!("server target {target_label} resolves, no hosts file"));

    return Ok((None, host));
  }

  let ip = proxy_ipv4().ok_or_else(|| {
    format!("{} {}", crate::tr!("Не удалось разрешить", "Failed to resolve"), proxy_host())
  })?;
  let path = game_dir.join("logs").join("hosts");

  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  // `jdk.net.hosts.file` replaces DNS for the JVM; every host the game needs must be listed.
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
  crate::diag::info(format!("server target {target_label} -> {ip}"));
  Ok((Some(path), host))
}

pub(super) fn ticket_host(server: Option<&str>, ticket: &str) -> String {
  match server.filter(|id| valid_server_id(id)) {
    Some(id) => format!("{id}.{ticket}{SERVER_SUFFIX}"),
    None => format!("{ticket}{SERVER_SUFFIX}"),
  }
}

/// API tickets are lowercase unpadded base32.
pub(super) fn valid_ticket(value: &str) -> bool {
  value.len() == 52
    && value
      .bytes()
      .all(|b| b.is_ascii_lowercase() || (b'2'..=b'7').contains(&b))
}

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
  // One launch at a time; the pid file appears only after the JVM starts.
  let _launch = begin_launch()?;

  Job::Play.reset();
  let ram_mb = clamp_ram(ram_mb.unwrap_or(4096).clamp(1024, 16 * 1024));

  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| valid_server_id(value));

  crate::diag::info(format!(
    "play_action start: ram={ram_mb} server={}",
    server.as_deref().unwrap_or("auto")
  ));

  match run_play(&app, &nickname, ram_mb, server.as_deref()).await {
    Ok(()) => Ok(()),
    Err(_) if Job::Play.cancelled() => {
      // A player cancel is not an error and has no log suffix.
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

  // A launch wins over a background install: prefetch stops at its next cancel check.
  Job::Prefetch.request();

  emit(app, crate::tr!("Подготовка…", "Preparing…"), 0.0);
  fs::create_dir_all(&game_dir).map_err(|e| e.to_string())?;

  let target = resolve_target(app, &game_dir, server).await?;
  let runtime = &target.runtime;
  let server = Some(target.server.as_str());
  let server_game = crate::common::server_game_dir(&game_dir, &target.server);
  let server_state = crate::common::server_state_dir(&game_dir, &target.server);
  fs::create_dir_all(&server_game).map_err(|e| e.to_string())?;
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

  let (manifest, loader, java, mods) = {
    let _install = install_lock().lock().await;

    let manifest = install_client(app, &game_dir, runtime, &paths, job, &sink, 2.0, 12.0).await?;
    let loader = install_loader(app, &game_dir, runtime, &paths, job, &sink, 12.0, 16.0).await?;
    install_libraries(app, &game_dir, &manifest, &paths, job, &sink, 16.0, 32.0).await?;

    emit(app, format!("Java {}", runtime.java_major), 33.0);
    let java = crate::java::ensure_jre(app, &game_dir, runtime.java_major, 33.0, 36.0, job, &sink).await?;

    let content = sync_content(app, &game_dir, server, &target.runtime.minecraft, job, &sink, 36.0, 40.0).await?;
    install_assets(app, &game_dir, &manifest, job, &sink, 40.0, 88.0).await?;
    crate::common::apply_dev_client_mod(&game_dir, &target.server)?;
    enforce_client_mod(&game_dir, &target, &content)?;

    emit(app, crate::tr!("Финальная настройка…", "Final setup…"), 92.0);
    super::profile::ensure_default_options(&server_game)?;
    super::profile::apply_pending_profile(&server_game, &server_state)?;
    ensure_pack_enabled(server).map_err(|e| format!("{}: {e}", crate::tr!("Ресурс-пак", "Resource pack")))?;
    if let Err(error) = crate::pack::adopt_synced_pack(app, server).await {
      crate::diag::warn(format!("pack meta: {error}"));
    }
    record_server_install(&game_dir, &target, &content);

    let mods: Vec<PathBuf> = content_mods(&content, &target.server, &target.runtime.minecraft)
      .iter()
      .map(|file| server_game.join(&file.path))
      .collect();

    (manifest, loader, java, mods)
  };

  let authlib = install_authlib(app, &game_dir, job).await?;

  // The proxy requires a join ticket issued to this account.
  let ticket = crate::auth::request_join_ticket(server, nickname).await?;

  // The game authenticates against our Yggdrasil session endpoint.
  let game = crate::auth::request_game_session().await?;

  let expected_mod_hashes = {
    let mod_paths = mods.clone();
    let game_for_mods = server_game.clone();
    tauri::async_runtime::spawn_blocking(move || {
      crate::commands::attest::collect_mod_hashes(&mod_paths, &game_for_mods)
    })
    .await
    .map_err(|error| format!("mod hash task: {error}"))??
  };

  let (attest_url, attest_token, session_id) =
    crate::commands::attest::start(app, nickname, server, &target.runtime.loader, &expected_mod_hashes)?;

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
    &session_id,
  );

  if result.is_err() {
    crate::commands::attest::stop();
  }

  result
}


#[cfg(test)]
mod tests {
  use super::{classify_launch_failure, LaunchFailureKind};

  #[test]
  fn maps_launch_failure_logs_to_actionable_kinds() {
    assert_eq!(
      classify_launch_failure("java.lang.OutOfMemoryError: Java heap space"),
      Some(LaunchFailureKind::OutOfMemory)
    );
    assert_eq!(
      classify_launch_failure("java.lang.UnsupportedClassVersionError: class file version 65.0"),
      Some(LaunchFailureKind::JavaVersion)
    );
    assert_eq!(
      classify_launch_failure("net.fabricmc.loader.impl.FormattedException: Mod resolution encountered an incompatible mod set"),
      Some(LaunchFailureKind::ModConflict)
    );
    assert_eq!(
      classify_launch_failure("org.spongepowered.asm.mixin.transformer.throwables.MixinTransformerError: boom"),
      Some(LaunchFailureKind::ModConflict)
    );
    assert_eq!(
      classify_launch_failure("java.util.zip.ZipException: zip END header not found"),
      Some(LaunchFailureKind::CorruptFiles)
    );
    assert_eq!(
      classify_launch_failure("Unrecognized option: --bad-flag"),
      Some(LaunchFailureKind::JvmOption)
    );
    assert_eq!(
      classify_launch_failure("Failed to verify username!"),
      Some(LaunchFailureKind::AuthSession)
    );
    assert_eq!(classify_launch_failure("ordinary startup log"), None);
  }
}
