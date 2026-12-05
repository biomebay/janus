use crate::common::{
  emit_prefetch, ensure_not_cancelled, get_game_dir, read_json, Job, Progress, Sink,
};
use crate::mojang::{
  artifact_path, library_allowed, native_artifact, AssetIndexFile, VersionManifest,
};
use crate::pack::{content_manifest_url, ensure_pack_enabled};
use crate::retry::{download_verified, emit, with_retry};
use crate::runtime::{LoaderProfile, RuntimeDescriptor, RuntimePaths, VersionIndex};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

/// API origin baked into this build; the UI uses it when the bundle was built
/// without `VITE_API_URL` (or to report where its requests actually go).
#[tauri::command]
pub fn api_base() -> &'static str {
  crate::common::api_base()
}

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
/// Mojang's version index: a stable list of every client id with its own
/// per-version document. The launcher never hardcodes a client version.
const VERSION_INDEX_URL: &str =
  "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

/// Client-side Yggdrasil agent: it points the game at our auth server and keeps
/// the session server (the proxy) talking to us instead of Mojang.
const AUTHLIB_VERSION: &str = "1.2.8";
const AUTHLIB_SHA1: &str = "0e0e66d8a4f91a26f33b9c09f5cdffce4a11f0b8";
const AUTHLIB_URL: &str =
  "https://github.com/yushijinhun/authlib-injector/releases/download/v1.2.8/authlib-injector-1.2.8.jar";

#[derive(Serialize, Deserialize)]
struct CatalogEnvelope {
  data: Option<Catalog>,
}

#[derive(Serialize, Deserialize)]
struct Catalog {
  #[serde(default, rename = "default")]
  default_server: Option<String>,
  #[serde(default)]
  servers: std::collections::HashMap<String, CatalogServer>,
}

#[derive(Serialize, Deserialize)]
struct CatalogServer {
  #[serde(default)]
  runtime: Option<RuntimeDescriptor>,
  #[serde(default)]
  content: Option<CatalogContent>,
  #[serde(default, rename = "clientMod")]
  client_mod: Option<String>,
  #[serde(default)]
  available: bool,
  #[serde(default)]
  excluded: bool,
}

#[derive(Serialize, Deserialize)]
struct CatalogContent {
  #[serde(default)]
  pack: Option<String>,
}

/// `group:artifact:version[:classifier]` -> maven relative path.
fn maven_path(name: &str) -> Option<String> {
  let mut parts = name.split(':');
  let group = parts.next()?;
  let artifact = parts.next()?;
  let version = parts.next()?;
  let classifier = parts.next();

  let file = match classifier {
    Some(classifier) => format!("{artifact}-{version}-{classifier}.jar"),
    None => format!("{artifact}-{version}.jar"),
  };

  Some(format!("{}/{}/{}/{}", group.replace('.', "/"), artifact, version, file))
}

#[derive(Serialize, Deserialize)]
struct ContentManifest {
  files: Vec<ContentFile>,
  #[serde(default)]
  bundles: std::collections::HashMap<String, BundleInfo>,
}

#[derive(Serialize, Deserialize)]
struct BundleInfo {
  version: String,
  #[serde(default)]
  #[allow(dead_code)]
  files: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone)]
struct ContentFile {
  path: String,
  hash: String,
  url: String,
  /// Content bundle: omitted and `base` ship always, `server:<id>` only for
  /// that backend.
  #[serde(default)]
  bundle: Option<String>,
  /// Client versions this file may be installed for. Empty = legacy entry,
  /// which belongs to the old 1.20.4-only manifest.
  #[serde(default, deserialize_with = "string_or_list")]
  minecraft: Vec<String>,
}

/// Accepts `"1.20.4"` and `["1.20.1", "1.20.4"]` for the same field.
fn string_or_list<'de, D>(deserializer: D) -> Result<Vec<String>, D::Error>
where
  D: serde::Deserializer<'de>,
{
  #[derive(Deserialize)]
  #[serde(untagged)]
  enum Value {
    One(String),
    Many(Vec<String>),
  }

  Ok(match Value::deserialize(deserializer)? {
    Value::One(value) => vec![value],
    Value::Many(values) => values,
  })
}

/// Whether a manifest entry belongs to the launch with `server` selected.
fn bundle_allowed(bundle: Option<&str>, server: Option<&str>) -> bool {
  match bundle {
    None | Some("") | Some("base") => true,
    Some(name) => match name.strip_prefix("server:") {
      Some(id) => server == Some(id),
      None => true,
    },
  }
}

/// Files without a `minecraft` list predate multi-version content and were
/// built for the 1.20.4 client.
fn file_minecraft_allowed(file: &ContentFile, minecraft: &str) -> bool {
  if file.minecraft.is_empty() {
    return minecraft == "1.20.4";
  }

  file.minecraft.iter().any(|version| version == minecraft)
}

fn content_file_allowed(file: &ContentFile, server: Option<&str>, minecraft: &str) -> bool {
  bundle_allowed(file.bundle.as_deref(), server) && file_minecraft_allowed(file, minecraft)
}

/// Bundle names to record for a server on one client version, newest first.
fn content_bundle_names(server: Option<&str>, minecraft: &str) -> Vec<String> {
  let mut names = vec![format!("base:{minecraft}"), "base".to_string()];

  if let Some(server) = server {
    names.insert(0, format!("server:{server}:{minecraft}"));
    names.insert(1, format!("server:{server}"));
  }

  names
}

fn content_bundle_version(
  manifest: &ContentManifest,
  server: Option<&str>,
  minecraft: &str,
) -> Option<String> {
  content_bundle_names(server, minecraft)
    .iter()
    .find_map(|name| manifest.bundles.get(name).map(|bundle| bundle.version.clone()))
}

/// Mod jars loaded for one launch.
///
/// `content/mods/**` is never scanned by Fabric, so every jar there is added
/// explicitly. Legacy server jars under `mods/<server>/` are also added by hand;
/// legacy base jars in `mods/` are auto-loaded by Fabric and must not be passed
/// twice.
fn content_mods<'a>(manifest: &'a ContentManifest, server: &str, minecraft: &str) -> Vec<&'a ContentFile> {
  manifest
    .files
    .iter()
    .filter(|file| content_file_allowed(file, Some(server), minecraft))
    .filter(|file| {
      file.path.ends_with(".jar")
        && (file.path.starts_with("content/mods/") || file.path.starts_with(&format!("mods/{server}/")))
    })
    .collect()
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

/// Step 1: version manifest + client jar, resolved from the runtime descriptor.
async fn install_client(
  app: &AppHandle,
  game_dir: &Path,
  runtime: &RuntimeDescriptor,
  paths: &RuntimePaths,
  job: Job,
  sink: &Sink,
  from: f64,
  to: f64,
) -> Result<VersionManifest, String> {
  crate::diag::info("stage: client");
  paths.ensure()?;

  // Fast path: an installed runtime needs no network at all. The client hash
  // still comes from the stored manifest, so a truncated jar is re-downloaded.
  if let Ok(manifest) = read_json::<VersionManifest>(&paths.version_json) {
    let artifact = &manifest.downloads.client;

    let installed = match artifact.sha1.as_deref() {
      Some(expected) => {
        paths.client.exists()
          && crate::common::verify_sha1_async(paths.client.clone(), expected.to_string()).await
      }
      None => paths.client.exists(),
    };

    if installed {
      return Ok(manifest);
    }
  }

  // Remember the descriptor next to the installed files: cleanup and support
  // diagnostics can tell which client a runtime directory belongs to.
  let _ = fs::write(
    &paths.meta_json,
    serde_json::to_vec_pretty(&serde_json::json!({ "runtime": runtime })).unwrap_or_default(),
  );

  let index = fetch_version_index(app, game_dir, job).await?;
  let entry = index
    .versions
    .iter()
    .find(|version| version.id == runtime.minecraft)
    .ok_or_else(|| {
      format!(
        "{}: {}",
        crate::tr!("Версия Minecraft отсутствует в индексе Mojang", "Minecraft version is not in the Mojang index"),
        runtime.minecraft
      )
    })?;

  let text = with_retry(app, crate::tr!("Манифест версии", "Version manifest"), Some(job), || {
    let url = entry.url.clone();
    Box::pin(async move {
      let response = crate::common::http_get(&url).await?;
      response.error_for_status().map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string())
    })
  })
  .await?;

  if let Some(expected) = &entry.sha1 {
    if !sha1_matches(text.as_bytes(), expected) {
      return Err(format!(
        "{}: {}",
        crate::tr!("Манифест версии повреждён", "Version manifest is corrupt"),
        runtime.minecraft
      ));
    }
  }

  fs::write(&paths.version_json, &text).map_err(|e| e.to_string())?;
  let manifest: VersionManifest = read_json(&paths.version_json)
    .map_err(|e| format!("{}: {e}", crate::tr!("Манифест версии", "Version manifest")))?;

  let artifact = &manifest.downloads.client;

  let client_ready = match artifact.sha1.as_deref() {
    Some(expected) => {
      paths.client.exists()
        && crate::common::verify_sha1_async(paths.client.clone(), expected.to_string()).await
    }
    None => paths.client.exists(),
  };

  if !client_ready {
    let progress = Progress::new(
      app,
      sink.clone(),
      crate::tr!("Загрузка клиента Minecraft…", "Downloading the Minecraft client…"),
      from,
      to,
    );

    download_verified(
      app,
      &artifact.url,
      &paths.client,
      job,
      artifact.sha1.as_deref(),
      Some(&progress),
    )
    .await?;
  }

  Ok(manifest)
}

/// Mojang's version index, cached so an offline rerun still resolves.
fn version_cache_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("versions.cache.json")
}

async fn fetch_version_index(app: &AppHandle, game_dir: &Path, job: Job) -> Result<VersionIndex, String> {
  let fetched = with_retry(app, crate::tr!("Индекс версий Mojang", "Mojang version index"), Some(job), || {
    Box::pin(async {
      let response = crate::common::http_get(VERSION_INDEX_URL).await?;
      response
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json::<VersionIndex>()
        .await
        .map_err(|e| e.to_string())
    })
  })
  .await;

  match fetched {
    Ok(index) => {
      let cache = version_cache_path(game_dir);
      if let Some(parent) = cache.parent() {
        let _ = fs::create_dir_all(parent);
      }
      if let Ok(raw) = serde_json::to_vec(&index) {
        let _ = fs::write(&cache, raw);
      }
      Ok(index)
    }
    Err(error) => match read_json::<VersionIndex>(&version_cache_path(game_dir)) {
      Ok(index) => {
        crate::diag::warn(format!("version index unavailable ({error}), using the cached copy"));
        Ok(index)
      }
      Err(_) => Err(error),
    },
  }
}

fn sha1_matches(bytes: &[u8], expected: &str) -> bool {
  use sha1::{Digest, Sha1};

  hex::encode(Sha1::digest(bytes)) == expected
}

/// Step 2: loader profile and its dependencies.
///
/// Fabric and Quilt expose the same profile shape, so both resolve through
/// their meta endpoint. Forge/NeoForge need an installer and are rejected with
/// a clear message instead of silently launching the wrong client.
async fn install_loader(
  app: &AppHandle,
  game_dir: &Path,
  runtime: &RuntimeDescriptor,
  paths: &RuntimePaths,
  job: Job,
  sink: &Sink,
  from: f64,
  to: f64,
) -> Result<Option<LoaderProfile>, String> {
  if runtime.is_vanilla() {
    let _ = fs::remove_file(&paths.loader_json);
    return Ok(None);
  }

  let cached = read_json::<LoaderProfile>(&paths.loader_json).ok();
  let version = runtime.loader_version.as_deref().unwrap_or_default();

  let profile = match cached {
    Some(profile) if !profile.libraries.is_empty() => profile,
    _ => {
      crate::diag::info(format!("stage: loader ({} {version})", runtime.loader));

      let base = match runtime.loader.as_str() {
        "fabric" => "https://meta.fabricmc.net/v2/versions/loader",
        "quilt" => "https://meta.quiltmc.org/v3/versions/loader",
        other => {
          return Err(format!(
            "{}: {other}",
            crate::tr!("Загрузчик пока не поддерживается лаунчером", "Loader is not supported by the launcher yet")
          ))
        }
      };

      let url = format!("{base}/{}/{version}/profile/json", runtime.minecraft);
      let fetched = with_retry(app, "Loader profile", Some(job), || {
        let url = url.clone();
        Box::pin(async move {
          let response = crate::common::http_get(&url).await?;
          response.error_for_status().map_err(|e| e.to_string())?.json::<LoaderProfile>().await.map_err(|e| e.to_string())
        })
      })
      .await;

      let profile = match fetched {
        Ok(profile) => profile,
        Err(error) => return Err(error),
      };

      fs::write(&paths.loader_json, serde_json::to_vec_pretty(&profile).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
      profile
    }
  };

  let total = profile.libraries.len().max(1);

  for (index, library) in profile.libraries.iter().enumerate() {
    ensure_not_cancelled(job)?;
    sink.emit(
      app,
      format!("Loader: {}/{total}", index + 1),
      from + ((index + 1) as f64 / total as f64) * (to - from),
    );

    let Some(relative) = maven_path(&library.name) else { continue };
    let path = game_dir.join("libraries").join(&relative);

    if path.exists() {
      continue;
    }

    let base = library.url.clone().unwrap_or_else(|| "https://maven.fabricmc.net/".to_string());
    let url = format!("{}/{relative}", base.trim_end_matches('/'));

    download_verified(app, &url, &path, job, None, None).await?;
  }

  Ok(Some(profile))
}

/// `authlib-injector` is a JVM agent, not a library: the game loads it with
/// `-javaagent` and it rewrites the session server calls to our API.
async fn install_authlib(app: &AppHandle, game_dir: &Path, job: Job) -> Result<PathBuf, String> {
  let relative = format!("libraries/authlib-injector-{AUTHLIB_VERSION}.jar");
  let path = game_dir.join(&relative);

  if path.exists() {
    return Ok(path);
  }

  emit(app, crate::tr!("Подготовка авторизации…", "Preparing authentication…"), 16.0);
  download_verified(app, AUTHLIB_URL, &path, job, Some(AUTHLIB_SHA1), None).await?;

  Ok(path)
}

/// Step 3: Mojang libraries plus the native archives for the current OS/arch.
/// Jars go to the shared maven cache, natives stay inside the runtime because
/// two client versions can ship different native sets.
async fn install_libraries(
  app: &AppHandle,
  game_dir: &Path,
  manifest: &VersionManifest,
  paths: &RuntimePaths,
  job: Job,
  sink: &Sink,
  from: f64,
  to: f64,
) -> Result<(), String> {
  crate::diag::info("stage: libraries");
  let natives_dir = &paths.natives;
  fs::create_dir_all(natives_dir).map_err(|e| e.to_string())?;

  let mut jars: Vec<(String, PathBuf, Option<String>)> = Vec::new();
  let mut natives: Vec<(String, PathBuf, String, Option<String>)> = Vec::new();

  for library in manifest.libraries.iter().filter(|library| library_allowed(library)) {
    if let Some(artifact) = &library.downloads.artifact {
      if let Some(relative) = artifact_path(library, artifact) {
        let path = game_dir.join("libraries").join(&relative);
        jars.push((artifact.url.clone(), path, artifact.sha1.clone()));
      }
    }

    if let Some(native) = native_artifact(library) {
      if let Some(relative) = artifact_path(library, native) {
        let path = game_dir.join("libraries").join(&relative);
        natives.push((native.url.clone(), path, library.name.clone(), native.sha1.clone()));
      }
    }
  }

  let total = jars.len() + len_safe(&natives);

  for (index, (url, path, sha1)) in jars.iter().enumerate() {
    ensure_not_cancelled(job)?;

    // An existing jar is only trusted when its hash matches: a truncated
    // download from an earlier run otherwise stays forever.
    if path.exists() {
      if sha1.as_deref().map_or(true, |expected| crate::common::verify_sha1(path, expected)) {
        continue;
      }

      let _ = fs::remove_file(path);
    }

    download_verified(app, url, path, job, sha1.as_deref(), None).await?;
    if index % 10 == 0 || index + 1 == jars.len() {
      sink.emit(
        app,
        format!("{}: {}/{}", crate::tr!("Библиотеки", "Libraries"), index + 1, jars.len()),
        from + ((index + 1) as f64 / total.max(1) as f64) * (to - from),
      );
    }
  }

  for (url, path, name, sha1) in &natives {
    ensure_not_cancelled(job)?;

    if path.exists() {
      if sha1.as_deref().map_or(true, |expected| crate::common::verify_sha1(path, expected)) {
        extract_natives(path, natives_dir).map_err(|e| format!("{} {name}: {e}", crate::tr!("Нативы", "Natives")))?;
        continue;
      }

      let _ = fs::remove_file(path);
    }

    download_verified(app, url, path, job, sha1.as_deref(), None).await?;
    extract_natives(path, natives_dir).map_err(|e| format!("{} {name}: {e}", crate::tr!("Нативы", "Natives")))?;
  }

  sink.emit(app, crate::tr!("Библиотеки готовы", "Libraries ready"), to);
  Ok(())
}

fn len_safe<T>(items: &[T]) -> usize {
  items.len()
}

fn extract_natives(archive: &Path, target: &Path) -> Result<(), String> {
  let file = fs::File::open(archive).map_err(|e| e.to_string())?;
  let mut zip = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

  for index in 0..zip.len() {
    let mut entry = zip.by_index(index).map_err(|e| e.to_string())?;
    let name = entry.name().to_string();

    if name.starts_with("META-INF/") || entry.is_dir() {
      continue;
    }

    if !(name.ends_with(".dll") || name.ends_with(".dylib") || name.ends_with(".so")) {
      continue;
    }

    let file_name = Path::new(&name)
      .file_name()
      .ok_or(crate::tr!("Пустое имя файла в архиве нативов", "Empty file name in the natives archive"))?
      .to_owned();

    let destination = target.join(file_name);
    let mut out = fs::File::create(&destination).map_err(|e| e.to_string())?;
    std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
  }

  Ok(())
}

fn manifest_cache_path() -> PathBuf {
  crate::common::get_game_dir().join("logs").join("manifest.cache.json")
}

async fn fetch_content_manifest(app: &AppHandle, job: Option<Job>) -> Result<ContentManifest, String> {
  let fetched = fetch_content_manifest_live(app, job).await;

  let cache = manifest_cache_path();

  match fetched {
    Ok(manifest) if manifest.files.iter().any(|file| !file.path.starts_with("libraries/")) => {
      if let Ok(raw) = serde_json::to_vec(&manifest) {
        let _ = fs::write(&cache, raw);
      }

      Ok(manifest)
    }
    other => {
      // A failed or empty response must not make the launcher delete content.
      if let Ok(raw) = fs::read(&cache) {
        if let Ok(manifest) = serde_json::from_slice::<ContentManifest>(&raw) {
          crate::diag::warn("manifest unavailable, using the cached copy");
          return Ok(manifest);
        }
      }

      match other {
        Ok(_) => Err(crate::tr!("Манифест контента пуст", "Content manifest is empty").into()),
        Err(error) => Err(error),
      }
    }
  }
}

async fn fetch_content_manifest_live(app: &AppHandle, job: Option<Job>) -> Result<ContentManifest, String> {
  with_retry(app, crate::tr!("Манифест контента", "Content manifest"), job, || Box::pin(async {
    let response = crate::common::http_get(&content_manifest_url()).await?;

    if response.status().as_u16() == 401 {
      let _ = crate::auth::delete_token();
      return Err(crate::tr!("Сессия истекла, войдите заново", "Session expired, please sign in again").to_string());
    }

    let value = response
      .error_for_status()
      .map_err(|e| e.to_string())?
      .json::<serde_json::Value>()
      .await
      .map_err(|e| e.to_string())?;

    let data = value
      .get("data")
      .cloned()
      .ok_or_else(|| crate::tr!("Пустой ответ манифеста", "Empty manifest response").to_string())?;

    serde_json::from_value::<ContentManifest>(data).map_err(|e| e.to_string())
  }))
  .await
}

/// Installed bundle versions from the last successful sync.
fn content_state_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("content.state.json")
}

#[derive(Serialize, Deserialize, Clone)]
struct FileStamp {
  size: u64,
  mtime: u64,
}

#[derive(Default, Serialize, Deserialize)]
struct ContentState {
  #[serde(default)]
  bundles: std::collections::HashMap<String, String>,
  #[serde(default)]
  files: std::collections::HashMap<String, FileStamp>,
}

fn read_content_state(game_dir: &Path) -> ContentState {
  let Ok(raw) = fs::read_to_string(content_state_path(game_dir)) else {
    return ContentState::default();
  };

  if let Ok(state) = serde_json::from_str::<ContentState>(&raw) {
    return state;
  }

  // Old format: a flat bundle -> version map.
  if let Ok(bundles) = serde_json::from_str::<std::collections::HashMap<String, String>>(&raw) {
    return ContentState { bundles, ..Default::default() };
  }

  ContentState::default()
}

fn write_content_state(game_dir: &Path, state: &ContentState) {
  if let Some(parent) = content_state_path(game_dir).parent() {
    let _ = fs::create_dir_all(parent);
  }

  if let Ok(raw) = serde_json::to_string_pretty(state) {
    let _ = fs::write(content_state_path(game_dir), raw);
  }
}

fn file_stamp(path: &Path) -> Option<FileStamp> {
  let meta = fs::metadata(path).ok()?;
  let mtime = meta
    .modified()
    .ok()?
    .duration_since(std::time::UNIX_EPOCH)
    .ok()?
    .as_secs();

  Some(FileStamp { size: meta.len(), mtime })
}

/// Step 4: custom Biomebay content (configs, mods, resource pack descriptor).
async fn sync_content(
  app: &AppHandle,
  game_dir: &Path,
  server: Option<&str>,
  minecraft: &str,
  job: Job,
  sink: &Sink,
  from: f64,
  to: f64,
) -> Result<ContentManifest, String> {
  crate::diag::info("stage: content");
  sink.emit(app, crate::tr!("Проверка файлов…", "Checking files…"), from);

  let manifest = fetch_content_manifest(app, Some(job)).await?;
  let mut state = read_content_state(game_dir);

  let files: Vec<ContentFile> = manifest
    .files
    .iter()
    // Game files (the client jar and Mojang libraries) come from the version
    // manifest, never from the content bucket.
    .filter(|file| !file.path.starts_with("libraries/") && file.path != "client.jar")
    .filter(|file| content_file_allowed(file, server, minecraft))
    .filter(|file| {
      let safe = crate::common::safe_content_path(&file.path);

      if !safe {
        crate::diag::warn(format!("unsafe content path ignored: {}", file.path));
      }

      safe
    })
    .cloned()
    .collect();

  if let Some(free) = crate::common::free_disk_mb(game_dir) {
    if free < 1024 {
      return Err(
        crate::tr!(
          "Мало места на диске: свободно {free} МБ. Освободите хотя бы 1 ГБ.",
          "Not enough disk space: {free} MB free. Free at least 1 GB.",
        )
        .replace("{free}", &free.to_string()),
      );
    }
  }

  let total = files.len().max(1);
  let step = (to - from) / total as f64;

  for (index, file) in files.iter().enumerate() {
    ensure_not_cancelled(job)?;

    let local = game_dir.join(&file.path);
    let window_from = from + index as f64 * step;
    let window_to = from + (index + 1) as f64 * step;
    let stage = format!("{}: {}/{}", crate::tr!("Файлы", "Files"), index + 1, total);

    // Cheap check first: an unchanged file (size + mtime) is not hashed again.
    if let Some(stamp) = state.files.get(&file.path) {
      if file_stamp(&local).is_some_and(|current| current.size == stamp.size && current.mtime == stamp.mtime) {
        sink.emit(app, stage, window_to);
        continue;
      }
    }

    if crate::common::verify_sha256_async(local.clone(), file.hash.clone()).await {
      if let Some(stamp) = file_stamp(&local) {
        state.files.insert(file.path.clone(), stamp);
      }
      sink.emit(app, stage, window_to);
      continue;
    }

    // Large jars stream their own bytes into the file's share of the range, so
    // a slow pack download does not look frozen.
    let progress = Progress::new(app, sink.clone(), stage.clone(), window_from, window_to);

    // A presigned URL can expire during a long sync: refresh the manifest once
    // and retry with the fresh link.
    let mut url = file.url.clone();
    let mut last_error = None;

    for attempt in 0..2 {
      let target = local.clone();
      let current = url.clone();

      match with_retry(app, &format!("{} {}", crate::tr!("Файл", "File"), file.path), Some(job), || Box::pin(async {
        crate::common::download_file(&current, &target, job, Some(&progress)).await
      }))
      .await
      {
        Ok(()) => {
          last_error = None;
          break;
        }
        Err(error) => {
          last_error = Some(error);

          if attempt == 0 {
            if let Ok(fresh) = fetch_content_manifest(app, Some(job)).await {
              if let Some(entry) = fresh.files.iter().find(|item| item.path == file.path) {
                url = entry.url.clone();
              }
            }
          }
        }
      }
    }

    if let Some(error) = last_error {
      return Err(error);
    }

    if !crate::common::verify_sha256_async(local.clone(), file.hash.clone()).await {
      return Err(format!("{}: {}", file.path, crate::tr!("хэш не совпал", "hash mismatch")));
    }

    if let Some(stamp) = file_stamp(&local) {
      state.files.insert(file.path.clone(), stamp);
    }

    sink.emit(app, stage, window_to);
  }

  // Everything the selected bundles need must be on disk before the game starts.
  if let Some(missing) = files.iter().find(|file| !game_dir.join(&file.path).is_file()) {
    return Err(format!("{}: {}", crate::tr!("Не установлен файл контента", "Content file is missing"), missing.path));
  }

  // Jars in the auto-scanned `mods/` tree that do not belong to this runtime
  // and server must disappear: Fabric would load a 1.20.4 mod on a 1.20.1
  // client. Content outside that tree is version-scoped by its path.
  let known: std::collections::HashSet<&str> = files
    .iter()
    .filter(|file| file.path.starts_with("mods/"))
    .map(|file| file.path.as_str())
    .collect();

  for entry in walkdir::WalkDir::new(game_dir.join("mods")) {
    let Ok(entry) = entry else { continue };
    let path = entry.path();

    if !path.is_file() || path.extension().map_or(true, |ext| ext != "jar") {
      continue;
    }

    let relative = path
      .strip_prefix(game_dir)
      .map(|p| p.to_string_lossy().replace('\\', "/"))
      .unwrap_or_default();

    if !known.contains(relative.as_str()) {
      crate::diag::info(format!("removing stale mod: {relative}"));
      let _ = fs::remove_file(path);
    }
  }

  for name in content_bundle_names(server, minecraft) {
    if let Some(bundle) = manifest.bundles.get(&name) {
      state.bundles.insert(name, bundle.version.clone());
    }
  }

  // Forget stamps of files that no longer exist.
  state.files.retain(|path, _| game_dir.join(path).is_file());
  write_content_state(game_dir, &state);

  Ok(manifest)
}

/// A few missing assets (skins, sounds) are tolerable; a broken CDN should fail
/// the launch instead of shipping a stripped game.
const MAX_SKIPPED_ASSETS: usize = 5;

/// Asset objects are tiny and latency-bound, so they are fetched in parallel:
/// ~3.8k sequential requests to Mojang's CDN take 15+ minutes on a home link.
const ASSET_CONCURRENCY: usize = 32;

/// Step 5: vanilla assets for the asset index declared in the manifest.
///
/// `sink` and `from`/`to` route progress to the launch bar or the prefetch card.
async fn install_assets(
  app: &AppHandle,
  game_dir: &Path,
  manifest: &VersionManifest,
  job: Job,
  sink: &Sink,
  from: f64,
  to: f64,
) -> Result<(), String> {
  crate::diag::info("stage: assets");
  let index = &manifest.asset_index;

  if !valid_asset_id(&index.id) {
    return Err(format!(
      "{}: {}",
      crate::tr!("Некорректный id индекса ассетов", "Invalid asset index id"),
      index.id
    ));
  }

  let index_path = game_dir.join("assets/indexes").join(format!("{}.json", index.id));

  // The index is immutable per version; a cached file with the manifest hash is
  // reused instead of downloading it on every launch.
  let cached = index_path.is_file()
    && match index.sha1.as_deref() {
      Some(expected) => {
        crate::common::verify_sha1_async(index_path.clone(), expected.to_string()).await
      }
      None => true,
    };

  let text = if cached {
    fs::read_to_string(&index_path).map_err(|e| e.to_string())?
  } else {
    let text = with_retry(app, crate::tr!("Индекс ассетов", "Asset index"), Some(job), || Box::pin(async {
      let response = crate::common::http_get(&index.url).await?;
      response.error_for_status().map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string())
    }))
    .await?;

    let parent = index_path
      .parent()
      .ok_or_else(|| crate::tr!("Некорректный путь индекса ассетов", "Invalid asset index path").to_string())?;
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    fs::write(&index_path, &text).map_err(|e| e.to_string())?;
    text
  };

  let parsed: AssetIndexFile = serde_json::from_str(&text).map_err(|e| format!("{}: {e}", crate::tr!("Индекс ассетов", "Asset index")))?;
  let total = parsed.objects.len().max(1);

  let report = |done: usize| {
    sink.emit(
      app,
      format!("{}: {done}/{total}", crate::tr!("Ресурсы", "Assets")),
      from + (done as f64 / total as f64) * (to - from),
    );
  };

  // The same index file backs every launch: only missing objects are fetched.
  let mut done = 0usize;
  let mut pending: Vec<String> = Vec::with_capacity(parsed.objects.len());

  for object in parsed.objects.values() {
    // The index comes from Mojang over the network; a malformed hash used to
    // panic here (panic = abort kills the whole launcher).
    if !valid_sha1(&object.hash) {
      return Err(format!(
        "{}: {}",
        crate::tr!("Битый индекс ассетов", "Malformed asset index"),
        object.hash
      ));
    }

    let path = game_dir.join("assets/objects").join(&object.hash[..2]).join(&object.hash);

    if path.is_file() {
      done += 1;
    } else {
      pending.push(object.hash.clone());
    }
  }

  if pending.is_empty() {
    report(done);
    return Ok(());
  }

  report(done);

  let mut skipped = 0usize;
  let mut last_emit = Instant::now();

  let mut downloads = futures_util::stream::iter(pending.into_iter().map(|hash| async move {
    let prefix = &hash[..2];
    let path = game_dir.join("assets/objects").join(prefix).join(&hash);

    // Mojang's CDN now serves objects as /<prefix>/<full-hash>, while the file
    // on disk keeps the classic layout /<prefix>/<hash-without-prefix>.
    let url = format!("https://resources.download.minecraft.net/{prefix}/{hash}");
    let result = download_verified(app, &url, &path, job, Some(&hash), None).await;

    (hash, result)
  }))
  .buffer_unordered(ASSET_CONCURRENCY);

  while let Some((hash, result)) = downloads.next().await {
    ensure_not_cancelled(job)?;
    done += 1;

    if let Err(error) = result {
      skipped += 1;
      crate::diag::warn(format!("asset skipped: {hash}: {error}"));

      if skipped >= MAX_SKIPPED_ASSETS {
        return Err(format!(
          "{}: {skipped}/{total}",
          crate::tr!("Не удалось скачать ресурсы игры", "Failed to download the game assets")
        ));
      }
    }

    if last_emit.elapsed() >= Duration::from_millis(200) || done == total {
      last_emit = Instant::now();
      report(done);
    }
  }

  report(done);
  Ok(())
}

/// Exact classpath of one runtime: only the libraries its manifest and loader
/// profile name. Walking the whole `libraries/` cache would mix artifacts of
/// different Minecraft versions and break the older client.
fn build_classpath(
  game_dir: &Path,
  paths: &RuntimePaths,
  manifest: &VersionManifest,
  loader: Option<&LoaderProfile>,
) -> Result<String, String> {
  let mut entries: Vec<PathBuf> = Vec::new();
  let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();

  let mut push = |relative: String, entries: &mut Vec<PathBuf>| {
    if !seen.insert(relative.clone()) {
      return Ok(());
    }

    let path = game_dir.join("libraries").join(&relative);

    if !path.is_file() {
      return Err(format!(
        "{}: {relative}",
        crate::tr!("Библиотека не установлена", "Library is not installed")
      ));
    }

    entries.push(path);
    Ok(())
  };

  for library in manifest.libraries.iter().filter(|library| library_allowed(library)) {
    if let Some(artifact) = &library.downloads.artifact {
      if let Some(relative) = artifact_path(library, artifact) {
        push(relative, &mut entries)?;
      }
    }
  }

  if let Some(profile) = loader {
    for library in &profile.libraries {
      if let Some(relative) = maven_path(&library.name) {
        push(relative, &mut entries)?;
      }
    }
  }

  entries.push(paths.client.clone());

  Ok(
    entries
      .iter()
      .map(|path| path.to_string_lossy().replace("\\\\?\\", ""))
      .collect::<Vec<_>>()
      .join(if cfg!(windows) { ";" } else { ":" }),
  )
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

/// Asset objects are addressed by their sha1, so anything else is a broken index.
fn valid_sha1(value: &str) -> bool {
  value.len() == 40 && value.chars().all(|c| c.is_ascii_hexdigit())
}

/// Asset index ids become file names (`assets/indexes/<id>.json`).
fn valid_asset_id(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 64
    && value
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

/// Launch arguments with credentials redacted: the access token is valid for a
/// day and the log is a plain file the user may share or sync.
fn masked_args(command: &std::process::Command) -> Vec<String> {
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
fn api_host_from(base: &str) -> Option<String> {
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
fn ticket_host(server: Option<&str>, ticket: &str) -> String {
  match server {
    Some(id) => format!("{id}.{ticket}{SERVER_SUFFIX}"),
    None => format!("{ticket}{SERVER_SUFFIX}"),
  }
}

/// The API issues base32 (lower case, no padding); anything else is a bug.
fn valid_ticket(value: &str) -> bool {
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

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentOverview {
  /// Bundle name -> ready | outdated | missing, from the last successful sync.
  bundles: std::collections::HashMap<String, String>,
}

#[tauri::command]
pub async fn content_overview(app: AppHandle) -> Result<ContentOverview, String> {
  let game_dir = get_game_dir();
  let manifest = fetch_content_manifest(&app, None).await?;
  let state = read_content_state(&game_dir);
  let mut bundles = std::collections::HashMap::new();

  for (name, info) in &manifest.bundles {
    let status = match state.bundles.get(name) {
      Some(version) if version == &info.version => "ready",
      Some(_) => "outdated",
      None => "missing",
    };

    bundles.insert(name.clone(), status.to_string());
  }

  Ok(ContentOverview { bundles })
}

fn directory_size(path: &Path) -> u64 {
  walkdir::WalkDir::new(path)
    .into_iter()
    .filter_map(Result::ok)
    .filter(|entry| entry.file_type().is_file())
    .filter_map(|entry| entry.metadata().ok())
    .map(|metadata| metadata.len())
    .sum()
}

#[derive(Serialize)]
pub struct DiskUsage {
  total: u64,
  runtimes: u64,
  assets: u64,
  libraries: u64,
  mods: u64,
  java: u64,
  packs: u64,
}

#[tauri::command]
pub fn disk_usage() -> DiskUsage {
  let game_dir = get_game_dir();
  let part = |name: &str| {
    let path = game_dir.join(name);
    if path.is_dir() { directory_size(&path) } else { 0 }
  };

  let runtimes = part("runtimes");
  let assets = part("assets");
  let libraries = part("libraries");
  let mods = part("mods") + part("content/mods");
  let java = part("java");
  let packs = part("resourcepacks");

  DiskUsage {
    total: runtimes + assets + libraries + mods + java + packs,
    runtimes,
    assets,
    libraries,
    mods,
    java,
    packs,
  }
}

#[derive(Serialize)]
pub struct CleanupReport {
  freed: u64,
  removed: Vec<String>,
}

/// Recently played servers keep their runtime even after leaving the catalog,
/// so a temporary removal does not force a full reinstall. The window and the
/// number of retained servers are bounded.
const RECENT_SERVER_KEEP: usize = 3;
const RECENT_SERVER_WINDOW_SECS: u64 = 30 * 24 * 60 * 60;

/// Up to `RECENT_SERVER_KEEP` servers used within the retention window, newest
/// first. Read from the same state file the prefetch/launch path writes.
fn recent_installs(game_dir: &Path) -> Vec<(String, ServerInstall)> {
  let state = fs::read_to_string(servers_state_path(game_dir))
    .ok()
    .and_then(|raw| serde_json::from_str::<ServersState>(&raw).ok())
    .unwrap_or_default();

  let now = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|elapsed| elapsed.as_secs())
    .unwrap_or(0);

  let mut recent: Vec<(String, ServerInstall)> = state
    .servers
    .into_iter()
    .filter(|(_, install)| {
      install
        .last_used
        .map(|used| now.saturating_sub(used) <= RECENT_SERVER_WINDOW_SECS)
        .unwrap_or(false)
    })
    .collect();

  recent.sort_by_key(|(_, install)| std::cmp::Reverse(install.last_used.unwrap_or(0)));
  recent.truncate(RECENT_SERVER_KEEP);
  recent
}

/// Removes runtimes, mods, packs and JREs that no catalog server uses.
///
/// `keep` are servers the player still has selected; their runtime is never
/// deleted even when the catalog dropped the entry a moment ago.
#[tauri::command]
pub async fn cleanup_content(app: AppHandle, keep: Vec<String>) -> Result<CleanupReport, String> {
  let game_dir = get_game_dir();
  let catalog = fetch_catalog(&app, &game_dir).await.ok_or_else(|| {
    crate::tr!(
      "Каталог серверов недоступен, очистка отменена",
      "The server catalog is unavailable, cleanup cancelled"
    )
    .to_string()
  })?;

  let mut keep_servers: std::collections::HashSet<String> = keep.into_iter().collect();
  keep_servers.extend(catalog.servers.keys().cloned());
  if let Some(default) = &catalog.default_server {
    keep_servers.insert(default.clone());
  }

  let mut keep_runtimes: std::collections::HashSet<String> = std::collections::HashSet::new();
  let mut keep_java: std::collections::HashSet<u32> = std::collections::HashSet::new();

  for server in &keep_servers {
    if let Some(runtime) = catalog.servers.get(server).and_then(|entry| entry.runtime.clone()) {
      if let Ok(runtime) = runtime.normalized() {
        keep_runtimes.insert(runtime.key());
        keep_java.insert(runtime.java_major);
      }
    }
  }

  // Servers played recently but already dropped from the catalog stay for a
  // bounded time; otherwise a temporary catalog change forces a reinstall.
  for (server, install) in recent_installs(&game_dir) {
    keep_servers.insert(server);

    if let Some(runtime) = install.runtime {
      keep_runtimes.insert(runtime);
    }
    if let Some(major) = install.java_major {
      keep_java.insert(major);
    }
  }

  let mut removed = Vec::new();
  let mut freed = 0u64;

  let remove_dir = |path: &Path, label: String, removed: &mut Vec<String>, freed: &mut u64| {
    if !path.is_dir() {
      return;
    }

    let size = directory_size(path);
    match fs::remove_dir_all(path) {
      Ok(()) => {
        *freed += size;
        removed.push(label);
      }
      Err(error) => crate::diag::warn(format!("cleanup: cannot remove {}: {error}", path.display())),
    }
  };

  let runtimes_dir = game_dir.join("runtimes");
  if let Ok(entries) = fs::read_dir(&runtimes_dir) {
    for entry in entries.flatten() {
      let name = entry.file_name().to_string_lossy().to_string();
      if entry.path().is_dir() && !keep_runtimes.contains(&name) {
        remove_dir(&entry.path(), format!("runtimes/{name}"), &mut removed, &mut freed);
      }
    }
  }

  let content_mods = game_dir.join("content").join("mods");
  if let Ok(entries) = fs::read_dir(&content_mods) {
    for version in entries.flatten() {
      if !version.path().is_dir() {
        continue;
      }

      if let Ok(servers) = fs::read_dir(version.path()) {
        for server in servers.flatten() {
          let name = server.file_name().to_string_lossy().to_string();
          if server.path().is_dir() && !keep_servers.contains(&name) {
            remove_dir(
              &server.path(),
              format!("content/mods/{}/{name}", version.file_name().to_string_lossy()),
              &mut removed,
              &mut freed,
            );
          }
        }
      }
    }
  }

  for entry in fs::read_dir(game_dir.join("resourcepacks")).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    let Some(server) = name.strip_suffix(".zip") else { continue };
    if !keep_servers.contains(server) && server != "base" {
      let size = entry.metadata().map(|meta| meta.len()).unwrap_or(0);
      if fs::remove_file(entry.path()).is_ok() {
        freed += size;
        removed.push(format!("resourcepacks/{name}"));
      }
    }
  }

  for entry in fs::read_dir(game_dir.join("mods")).into_iter().flatten().flatten() {
    if !entry.path().is_dir() {
      continue;
    }

    let name = entry.file_name().to_string_lossy().to_string();
    if !keep_servers.contains(&name) {
      remove_dir(&entry.path(), format!("mods/{name}"), &mut removed, &mut freed);
    }
  }

  for entry in fs::read_dir(game_dir.join("java")).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    let Some(major) = name.strip_prefix("jre").and_then(|value| value.parse::<u32>().ok()) else { continue };

    if !keep_java.contains(&major) {
      remove_dir(&entry.path(), format!("java/{name}"), &mut removed, &mut freed);
    }
  }

  crate::diag::info(format!(
    "cleanup: freed {freed} bytes, removed {} entries",
    removed.len()
  ));

  Ok(CleanupReport { freed, removed })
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

/// Runtime catalog from the API: which client each server needs. It is small
/// and static, so it is cached next to the logs; a panel outage must not stop
/// the launcher from knowing how to start a client.
fn catalog_cache_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("catalog.cache.json")
}

async fn fetch_catalog(_app: &AppHandle, game_dir: &Path) -> Option<Catalog> {
  let url = format!("{}/server/catalog", crate::common::api_base());

  let fetched = async {
    let response = tokio::time::timeout(
      std::time::Duration::from_secs(10),
      crate::common::http_get(&url),
    )
    .await
    .map_err(|_| "timeout".to_string())??;

    let value = response
      .error_for_status()
      .map_err(|e| e.to_string())?
      .json::<CatalogEnvelope>()
      .await
      .map_err(|e| e.to_string())?;

    value.data.ok_or_else(|| "empty catalog".to_string())
  }
  .await;

  match fetched {
    Ok(catalog) => {
      let cache = catalog_cache_path(game_dir);
      if let Some(parent) = cache.parent() {
        let _ = fs::create_dir_all(parent);
      }
      if let Ok(raw) = serde_json::to_vec(&catalog) {
        let _ = fs::write(&cache, raw);
      }
      Some(catalog)
    }
    Err(error) => match read_json::<Catalog>(&catalog_cache_path(game_dir)) {
      Ok(catalog) => {
        crate::diag::warn(format!("runtime catalog unavailable ({error}), using the cached copy"));
        Some(catalog)
      }
      Err(_) => {
        crate::diag::warn(format!("runtime catalog unavailable ({error})"));
        None
      }
    },
  }
}

fn catalog_default(catalog: &Catalog) -> Option<String> {
  catalog
    .default_server
    .clone()
    .filter(|server| catalog.servers.contains_key(server))
    .or_else(|| {
      // A default that disappeared must not brick Play: use any listed server,
      // preferring lobby when the API did not mark one.
      catalog
        .servers
        .keys()
        .find(|server| server.as_str() == "lobby")
        .cloned()
        .or_else(|| catalog.servers.keys().next().cloned())
    })
}

fn no_catalog_servers() -> String {
  crate::tr!("В каталоге нет доступных серверов", "The catalog has no servers").to_string()
}

struct PlayTarget {
  server: String,
  runtime: RuntimeDescriptor,
  pack: Option<String>,
  client_mod: String,
}

/// Resolves the server id and its runtime in one catalog read.
///
/// `requested = None` means "the network default": that is what a click on Play
/// right after login sends. The API is the only source of truth; a missing
/// catalog is an error, not a silent fallback to another client version.
async fn resolve_target(
  app: &AppHandle,
  game_dir: &Path,
  requested: Option<&str>,
) -> Result<PlayTarget, String> {
  let Some(catalog) = fetch_catalog(app, game_dir).await else {
    return Err(crate::tr!(
      "Каталог серверов недоступен, проверьте сеть",
      "The server catalog is unavailable, check the network"
    )
    .to_string());
  };

  let server = match requested {
    Some(server) if catalog.servers.contains_key(server) => server.to_string(),
    Some(server) => {
      // The list in the UI can be stale for a moment after a server is
      // removed; fall back to the default instead of failing the launch.
      crate::diag::warn(format!("requested server {server} is not in the catalog, using the default"));
      catalog_default(&catalog).ok_or_else(no_catalog_servers)?
    }
    None => catalog_default(&catalog).ok_or_else(no_catalog_servers)?,
  };

  let entry = catalog.servers.get(&server);

  if let Some(entry) = entry {
    if !entry.available {
      return Err(format!(
        "{}: {server}",
        crate::tr!("Сервер закрыт для входа", "This server is closed for joining")
      ));
    }
  }

  let runtime = match entry.and_then(|entry| entry.runtime.clone()) {
    Some(runtime) => runtime.normalized()?,
    None => {
      return Err(format!(
        "{}: {server}",
        crate::tr!(
          "Для сервера не настроен клиентский рантайм",
          "The server has no client runtime configured"
        )
      ))
    }
  };
  let pack = entry.and_then(|entry| entry.content.as_ref()).and_then(|content| content.pack.clone());
  let client_mod = entry
    .and_then(|entry| entry.client_mod.clone())
    .filter(|value| value == "optional")
    .unwrap_or_else(|| "required".to_string());

  Ok(PlayTarget { server, runtime, pack, client_mod })
}

/// Serializes installs: a background prefetch and a Play click can overlap.
fn install_lock() -> &'static tokio::sync::Mutex<()> {
  static LOCK: std::sync::OnceLock<tokio::sync::Mutex<()>> = std::sync::OnceLock::new();
  LOCK.get_or_init(|| tokio::sync::Mutex::new(()))
}

fn servers_state_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("servers.state.json")
}

/// What is installed for one server, from the last successful prefetch/launch.
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ServerInstall {
  runtime: Option<String>,
  minecraft: Option<String>,
  bundle: Option<String>,
  pack: Option<String>,
  java_major: Option<u32>,
  last_used: Option<u64>,
}

#[derive(Default, Serialize, Deserialize)]
struct ServersState {
  #[serde(default)]
  servers: std::collections::HashMap<String, ServerInstall>,
}

fn record_server_install(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) {
  let path = servers_state_path(game_dir);
  let mut state = fs::read_to_string(&path)
    .ok()
    .and_then(|raw| serde_json::from_str::<ServersState>(&raw).ok())
    .unwrap_or_default();

  let bundle = content_bundle_version(manifest, Some(&target.server), &target.runtime.minecraft);

  state.servers.insert(
    target.server.clone(),
    ServerInstall {
      runtime: Some(target.runtime.key()),
      minecraft: Some(target.runtime.minecraft.clone()),
      bundle,
      pack: target.pack.clone(),
      java_major: Some(target.runtime.java_major),
      last_used: std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .ok()
        .map(|elapsed| elapsed.as_secs()),
    },
  );

  if let Some(parent) = path.parent() {
    let _ = fs::create_dir_all(parent);
  }

  if let Ok(raw) = serde_json::to_vec_pretty(&state) {
    let _ = fs::write(path, raw);
  }
}

/// A required client mod must be on disk **and** built for this runtime's
/// Minecraft version; otherwise the launch would silently open vanilla, or a
/// client patched for another version would be loaded.
fn enforce_client_mod(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) -> Result<(), String> {
  if target.client_mod != "required" {
    return Ok(());
  }

  let server_prefix = format!("mods/{}/", target.server);
  // `client_mod: required` means the Biomebay client mod itself, not just any
  // base jar: fabric-api on disk must not make the launch look complete.
  let base_jar = |file: &ContentFile| {
    file.path.starts_with("mods/")
      && file.path.ends_with(".jar")
      && !file.path.starts_with(&server_prefix)
      && matches!(file.bundle.as_deref(), None | Some("") | Some("base"))
      && crate::common::safe_content_path(&file.path)
      && file.path.rsplit('/').next().is_some_and(|name| name.starts_with("biomebay-client"))
  };

  let matches_runtime = |file: &ContentFile| {
    base_jar(file)
      && file_minecraft_allowed(file, &target.runtime.minecraft)
      && game_dir.join(&file.path).is_file()
  };

  if manifest.files.iter().any(matches_runtime) {
    return Ok(());
  }

  let installed_other_version = manifest
    .files
    .iter()
    .any(|file| base_jar(file) && game_dir.join(&file.path).is_file());

  let message = if installed_other_version {
    crate::tr!(
      "Клиентский мод установлен, но не для этой версии Minecraft",
      "The client mod is installed, but not for this Minecraft version"
    )
  } else {
    crate::tr!(
      "Клиентский мод не установлен для этой версии",
      "The client mod is not installed for this version"
    )
  };

  Err(format!("{message}: {} ({})", target.server, target.runtime.minecraft))
}

#[derive(Clone, Default, serde::Serialize)]
pub struct PrefetchState {
  server: Option<String>,
  minecraft: Option<String>,
  running: bool,
  ready: bool,
  error: Option<String>,
}

fn prefetch_map() -> &'static std::sync::Mutex<std::collections::HashMap<String, PrefetchState>> {
  static MAP: std::sync::OnceLock<std::sync::Mutex<std::collections::HashMap<String, PrefetchState>>> =
    std::sync::OnceLock::new();

  MAP.get_or_init(|| std::sync::Mutex::new(std::collections::HashMap::new()))
}

fn prefetch_state(server: &str) -> Option<PrefetchState> {
  prefetch_map().lock().ok().and_then(|map| map.get(server).cloned())
}

fn prefetch_states() -> std::collections::HashMap<String, PrefetchState> {
  prefetch_map().lock().map(|map| map.clone()).unwrap_or_default()
}

fn set_prefetch(server: &str, state: PrefetchState) {
  if let Ok(mut map) = prefetch_map().lock() {
    map.insert(server.to_string(), state);
  }
}

#[tauri::command]
pub fn prefetch_status() -> std::collections::HashMap<String, PrefetchState> {
  prefetch_states()
}

/// Stops a background prefetch without touching a running launch.
#[tauri::command]
pub fn cancel_prefetch() {
  Job::Prefetch.request();
}

/// Installs one server's client, content and pack in the background.
///
/// `server = None` means the catalog default, which is what the launcher warms
/// right after login.
#[tauri::command]
pub async fn prefetch(app: AppHandle, server: Option<String>) -> Result<PrefetchState, String> {
  let game_dir = get_game_dir();
  let _ = fs::create_dir_all(&game_dir);

  let target = resolve_target(&app, &game_dir, server.as_deref()).await?;
  let key = target.server.clone();

  if let Some(state) = prefetch_state(&key) {
    if state.running {
      return Ok(state);
    }
  }

  // A previous prefetch may have left its flag set.
  Job::Prefetch.reset();

  set_prefetch(
    &key,
    PrefetchState {
      server: Some(key.clone()),
      minecraft: Some(target.runtime.minecraft.clone()),
      running: true,
      ready: false,
      error: None,
    },
  );
  crate::diag::info(format!("prefetch start: {key}"));

  let result = prefetch_server(&app, &game_dir, &target).await;

  let state = match result {
    Ok(()) => PrefetchState {
      server: Some(key.clone()),
      minecraft: Some(target.runtime.minecraft.clone()),
      running: false,
      ready: true,
      error: None,
    },
    Err(error) => {
      crate::diag::warn(format!("prefetch failed: {key}: {error}"));
      let previous = prefetch_state(&key).unwrap_or_default();
      PrefetchState { running: false, ready: false, error: Some(error.clone()), ..previous }
    }
  };

  set_prefetch(&key, state.clone());

  match &state.error {
    None => {
      let _ = app.emit("prefetch-done", state.clone());
    }
    Some(error) => {
      let _ = app.emit("prefetch-error", error.clone());
    }
  }

  // The state, including the error, is the reply: the UI needs the server id
  // to show the failure on the right list item.
  Ok(state)
}

async fn prefetch_server(app: &AppHandle, game_dir: &Path, target: &PlayTarget) -> Result<(), String> {
  let job = Job::Prefetch;
  let paths = RuntimePaths::new(game_dir, &target.runtime);

  crate::diag::info(format!(
    "prefetch: server={} runtime={}",
    target.server,
    target.runtime.key()
  ));

  let _install = install_lock().lock().await;
  ensure_not_cancelled(job)?;

  let sink = Sink::Server(target.server.clone());

  emit_prefetch(app, &target.server, format!("{}: {}", crate::tr!("Клиент", "Client"), target.runtime.minecraft), 5.0);
  let manifest = install_client(app, game_dir, &target.runtime, &paths, job, &sink, 5.0, 15.0).await?;
  install_loader(app, game_dir, &target.runtime, &paths, job, &sink, 15.0, 18.0).await?;
  install_libraries(app, game_dir, &manifest, &paths, job, &sink, 18.0, 35.0).await?;
  ensure_not_cancelled(job)?;

  emit_prefetch(app, &target.server, format!("Java {}", target.runtime.java_major), 35.0);
  crate::java::ensure_jre(app, game_dir, target.runtime.java_major, 35.0, 52.0, job, &sink).await?;
  ensure_not_cancelled(job)?;

  // Content 52-68 and assets 68-90: the two heavy stages report their own
  // progress, so the card no longer sits on one number for the whole install.
  let content = sync_content(app, game_dir, Some(&target.server), &target.runtime.minecraft, job, &sink, 52.0, 68.0).await?;
  install_assets(app, game_dir, &manifest, job, &sink, 68.0, 90.0).await?;
  enforce_client_mod(game_dir, target, &content)?;

  emit_prefetch(app, &target.server, crate::tr!("Ресурс-пак…", "Resource pack…"), 90.0);
  ensure_pack_enabled(Some(&target.server))
    .map_err(|e| format!("{}: {e}", crate::tr!("Ресурс-пак", "Resource pack")))?;
  if let Err(error) = crate::pack::adopt_synced_pack(app, Some(&target.server)).await {
    crate::diag::warn(format!("pack meta: {error}"));
  }

  record_server_install(game_dir, target, &content);

  emit_prefetch(app, &target.server, crate::tr!("Готово", "Ready"), 100.0);
  crate::diag::info(format!(
    "prefetch ready: server={} runtime={}",
    target.server,
    target.runtime.key()
  ));

  Ok(())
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
  let ticket = crate::auth::request_join_ticket(server).await?;

  // The game authenticates the session against our Yggdrasil, so the proxy can
  // verify it instead of trusting the nickname.
  let game = crate::auth::request_game_session().await?;

  launch_game(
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
  )
}

#[cfg(test)]
mod tests {
  use super::{
    api_host_from, build_classpath, catalog_default, content_bundle_version, content_file_allowed,
    content_mods, enforce_client_mod, masked_args, ticket_host, valid_ticket, Catalog, CatalogServer,
    ContentFile, ContentManifest, PlayTarget,
  };
  use crate::auth::dash_uuid;
  use crate::mojang::{Artifact, Downloads, Library, LibraryDownloads, VersionManifest};
  use crate::runtime::{RuntimeDescriptor, RuntimePaths};
  use std::path::Path;

  const TICKET: &str = "cjwwsjerq6ytlkcf36td25zcpdcnyeaqmilxnab5ua25ru3gwzlq";

  fn runtime_paths(game_dir: &Path) -> RuntimePaths {
    RuntimePaths::new(
      game_dir,
      &RuntimeDescriptor {
        minecraft: "1.20.4".to_string(),
        loader: "fabric".to_string(),
        loader_version: Some("0.16.14".to_string()),
        java_major: 21,
      },
    )
  }

  fn manifest_with(libraries: Vec<Library>) -> VersionManifest {
    VersionManifest {
      id: "1.20.4".to_string(),
      libraries,
      downloads: Downloads {
        client: Artifact { path: None, url: "https://example.invalid/client.jar".to_string(), sha1: None },
      },
      asset_index: crate::mojang::AssetIndexRef {
        id: "12".to_string(),
        url: "https://example.invalid/index.json".to_string(),
        sha1: None,
      },
    }
  }

  fn library(name: &str, relative: &str) -> Library {
    Library {
      name: name.to_string(),
      downloads: LibraryDownloads {
        artifact: Some(Artifact {
          path: Some(relative.to_string()),
          url: "https://example.invalid/library.jar".to_string(),
          sha1: None,
        }),
        classifiers: Default::default(),
      },
      rules: Vec::new(),
      natives: Default::default(),
    }
  }

  fn catalog(default_server: Option<&str>, servers: &[&str]) -> Catalog {
    Catalog {
      default_server: default_server.map(str::to_string),
      servers: servers
        .iter()
        .map(|server| {
          (
            (*server).to_string(),
            CatalogServer {
              runtime: None,
              content: None,
              client_mod: None,
              available: true,
              excluded: false,
            },
          )
        })
        .collect(),
    }
  }

  #[test]
  fn catalog_default_falls_back_when_the_flag_is_missing_or_stale() {
    assert_eq!(catalog_default(&catalog(Some("lobby"), &["lobby", "bisquite"])).as_deref(), Some("lobby"));
    assert_eq!(catalog_default(&catalog(Some("gone"), &["lobby", "bisquite"])).as_deref(), Some("lobby"));
    assert_eq!(catalog_default(&catalog(None, &["lobby", "bisquite"])).as_deref(), Some("lobby"));
    assert_eq!(catalog_default(&catalog(None, &[])), None);
  }

  fn content_file(path: &str, bundle: Option<&str>, minecraft: &[&str]) -> ContentFile {
    ContentFile {
      path: path.to_string(),
      hash: "h".to_string(),
      url: "https://example.invalid/file".to_string(),
      bundle: bundle.map(str::to_string),
      minecraft: minecraft.iter().map(|value| (*value).to_string()).collect(),
    }
  }

  #[test]
  fn content_files_are_filtered_by_client_version() {
    let legacy = content_file("mods/sodium-1.20.4.jar", None, &[]);
    let shared = content_file("mods/biomebay-client-1.4.0.jar", Some("base"), &["1.20.1", "1.20.4"]);
    let old = content_file("content/mods/1.20.1/sodium.jar", Some("base"), &["1.20.1"]);
    let server = content_file("content/mods/1.20.1/bisquite/hud.jar", Some("server:bisquite"), &["1.20.1"]);

    assert!(content_file_allowed(&legacy, Some("bisquite"), "1.20.4"));
    assert!(!content_file_allowed(&legacy, Some("bisquite"), "1.20.1"));
    assert!(content_file_allowed(&shared, Some("bisquite"), "1.20.1"));
    assert!(content_file_allowed(&old, Some("bisquite"), "1.20.1"));
    assert!(!content_file_allowed(&old, Some("bisquite"), "1.20.4"));
    assert!(content_file_allowed(&server, Some("bisquite"), "1.20.1"));
    assert!(!content_file_allowed(&server, Some("lobby"), "1.20.1"));
  }

  #[test]
  fn only_versioned_mods_are_added_explicitly() {
    let manifest = ContentManifest {
      files: vec![
        content_file("mods/sodium-1.20.4.jar", None, &[]),
        content_file("mods/biomebay-client-1.4.0.jar", Some("base"), &["1.20.1", "1.20.4"]),
        content_file("content/mods/1.20.1/fabric-api.jar", Some("base"), &["1.20.1"]),
        content_file("content/mods/1.20.1/bisquite/hud.jar", Some("server:bisquite"), &["1.20.1"]),
        content_file("content/mods/1.20.1/lobby/hud.jar", Some("server:lobby"), &["1.20.1"]),
      ],
      bundles: Default::default(),
    };

    let mods = content_mods(&manifest, "bisquite", "1.20.1");
    let paths: Vec<&str> = mods.iter().map(|file| file.path.as_str()).collect();

    assert_eq!(
      paths,
      vec![
        "content/mods/1.20.1/fabric-api.jar",
        "content/mods/1.20.1/bisquite/hud.jar",
      ]
    );

    assert!(content_mods(&manifest, "bisquite", "1.20.4").is_empty());
  }

  #[test]
  fn client_mod_gate_requires_a_build_for_the_runtime_version() {
    let game_dir = std::env::temp_dir().join(format!("janus-client-mod-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&game_dir);
    std::fs::create_dir_all(game_dir.join("mods")).unwrap();
    std::fs::write(game_dir.join("mods/biomebay-client-1.20.4.jar"), b"jar").unwrap();

    let target = |minecraft: &str| PlayTarget {
      server: "lobby".to_string(),
      runtime: RuntimeDescriptor {
        minecraft: minecraft.to_string(),
        loader: "fabric".to_string(),
        loader_version: Some("0.16.14".to_string()),
        java_major: 21,
      },
      pack: None,
      client_mod: "required".to_string(),
    };

    let manifest = ContentManifest {
      files: vec![ContentFile {
        path: "mods/biomebay-client-1.20.4.jar".to_string(),
        hash: String::new(),
        url: String::new(),
        bundle: Some("base".to_string()),
        minecraft: vec!["1.20.4".to_string()],
      }],
      bundles: Default::default(),
    };

    assert!(enforce_client_mod(&game_dir, &target("1.20.4"), &manifest).is_ok());

    let error = enforce_client_mod(&game_dir, &target("1.20.1"), &manifest).unwrap_err();
    assert!(error.contains("1.20.1"), "{error}");

    // Another base jar on disk is not the client mod: fabric-api alone must not
    // make a launch look complete.
    std::fs::write(game_dir.join("mods/fabric-api-0.92.1.jar"), b"jar").unwrap();
    let only_api = ContentManifest {
      files: vec![ContentFile {
        path: "mods/fabric-api-0.92.1.jar".to_string(),
        hash: String::new(),
        url: String::new(),
        bundle: Some("base".to_string()),
        minecraft: vec!["1.20.4".to_string()],
      }],
      bundles: Default::default(),
    };
    assert!(enforce_client_mod(&game_dir, &target("1.20.4"), &only_api).is_err());

    let _ = std::fs::remove_dir_all(&game_dir);
  }

  #[test]
  fn bundle_version_prefers_the_server_and_version() {
    let mut manifest = ContentManifest { files: Vec::new(), bundles: Default::default() };
    manifest.bundles.insert("base:1.20.1".to_string(), super::BundleInfo { version: "base-v".to_string(), files: Vec::new() });
    manifest.bundles.insert("server:bisquite:1.20.1".to_string(), super::BundleInfo { version: "bisquite-v".to_string(), files: Vec::new() });

    assert_eq!(
      content_bundle_version(&manifest, Some("bisquite"), "1.20.1").as_deref(),
      Some("bisquite-v")
    );
    assert_eq!(
      content_bundle_version(&manifest, Some("lobby"), "1.20.1").as_deref(),
      Some("base-v")
    );
  }

  #[test]
  fn classpath_contains_only_the_runtime_libraries() {
    let game_dir = std::env::temp_dir().join(format!("janus-cp-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&game_dir);

    let wanted = "net/example/wanted/1.0/wanted-1.0.jar";
    let stray = "net/example/stray/2.0/stray-2.0.jar";

    for relative in [wanted, stray] {
      let path = game_dir.join("libraries").join(relative);
      std::fs::create_dir_all(path.parent().unwrap()).unwrap();
      std::fs::write(path, b"jar").unwrap();
    }

    let paths = runtime_paths(&game_dir);
    paths.ensure().unwrap();
    std::fs::write(&paths.client, b"client").unwrap();

    let manifest = manifest_with(vec![library("net.example:wanted:1.0", wanted)]);
    let classpath = build_classpath(&game_dir, &paths, &manifest, None).unwrap();

    assert!(classpath.contains(wanted));
    assert!(classpath.contains(&*paths.client.to_string_lossy()));
    // A jar from another runtime is in the shared cache but must never load.
    assert!(!classpath.contains(stray));

    let _ = std::fs::remove_dir_all(&game_dir);
  }

  #[test]
  fn classpath_fails_when_a_library_was_not_installed() {
    let game_dir = std::env::temp_dir().join(format!("janus-cp-missing-{}", std::process::id()));
    let paths = runtime_paths(&game_dir);
    let manifest = manifest_with(vec![library(
      "net.example:missing:1.0",
      "net/example/missing/1.0/missing-1.0.jar",
    )]);

    let error = build_classpath(&game_dir, &paths, &manifest, None).unwrap_err();

    assert!(error.contains("missing-1.0.jar"));
  }

  #[test]
  fn launch_args_hide_the_access_token() {
    let mut command = std::process::Command::new("java");
    command.args(["-Xmx2g", "--accessToken", "deadbeef", "--uuid", "abc", "--clientToken=cafe"]);

    assert_eq!(
      masked_args(&command),
      vec!["-Xmx2g", "--accessToken", "***", "--uuid", "abc", "--clientToken=***"],
    );
  }

  #[test]
  fn host_carries_the_ticket() {
    assert_eq!(
      ticket_host(Some("bisquite"), TICKET),
      format!("bisquite.{TICKET}.play.fasberry.fun")
    );
    assert_eq!(
      ticket_host(None, TICKET),
      format!("{TICKET}.play.fasberry.fun")
    );
  }

  #[test]
  fn api_host_is_parsed_from_the_base_url() {
    let host = |value: &str| api_host_from(value);

    assert_eq!(host("https://api.fasberry.fun").as_deref(), Some("api.fasberry.fun"));
    assert_eq!(
      host("https://api.fasberry.fun/yggdrasil").as_deref(),
      Some("api.fasberry.fun")
    );
    assert_eq!(host("http://127.0.0.1:3000/").as_deref(), Some("127.0.0.1"));
    assert_eq!(host("https://"), None);
  }

  #[test]
  fn yggdrasil_id_gets_dashes() {
    assert_eq!(
      dash_uuid("b2097671e902320db672bced03ad5e9a"),
      "b2097671-e902-320d-b672-bced03ad5e9a"
    );
    // Already dashed or malformed input is returned untouched.
    assert_eq!(dash_uuid("not-a-uuid"), "not-a-uuid");
  }

  #[test]
  fn ticket_must_be_base32() {
    assert!(valid_ticket(TICKET));
    assert!(!valid_ticket(&TICKET[..51]));
    assert!(!valid_ticket(&format!("{TICKET}a")));
    assert!(!valid_ticket(&TICKET.to_uppercase()));
    assert!(!valid_ticket(&TICKET.replace('c', "1")));
    assert!(!valid_ticket(&TICKET.replace('c', "8")));
    assert!(!valid_ticket(""));
  }
}
