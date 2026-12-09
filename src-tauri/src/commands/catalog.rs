//! Catalog, content manifest and per-server content install state.

use crate::common::{ensure_not_cancelled, read_json, Job, Progress, Sink};
use crate::pack::content_manifest_url;
use crate::retry::with_retry;
use crate::runtime::RuntimeDescriptor;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

#[derive(Serialize, Deserialize)]
struct CatalogEnvelope {
  data: Option<Catalog>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Catalog {
  #[serde(default, rename = "default")]
  pub(super) default_server: Option<String>,
  #[serde(default)]
  pub(super) servers: std::collections::HashMap<String, CatalogServer>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct CatalogServer {
  #[serde(default)]
  pub(super) runtime: Option<RuntimeDescriptor>,
  #[serde(default)]
  pub(super) content: Option<CatalogContent>,
  #[serde(default, rename = "clientMod")]
  pub(super) client_mod: Option<String>,
  #[serde(default)]
  pub(super) available: bool,
  #[serde(default)]
  pub(super) excluded: bool,
}

#[derive(Serialize, Deserialize)]
pub(super) struct CatalogContent {
  #[serde(default)]
  pub(super) pack: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct ContentManifest {
  pub(super) files: Vec<ContentFile>,
  #[serde(default)]
  pub(super) bundles: std::collections::HashMap<String, BundleInfo>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct BundleInfo {
  pub(super) version: String,
  #[serde(default)]
  #[allow(dead_code)]
  pub(super) files: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone)]
pub(super) struct ContentFile {
  pub(super) path: String,
  pub(super) hash: String,
  pub(super) url: String,
  /// Content bundle: omitted and `base` ship always, `server:<id>` only for
  /// that backend.
  #[serde(default)]
  pub(super) bundle: Option<String>,
  /// Client versions this file may be installed for. Empty = legacy entry,
  /// which belongs to the old 1.20.4-only manifest.
  #[serde(default, deserialize_with = "string_or_list")]
  pub(super) minecraft: Vec<String>,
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

pub(super) fn content_file_allowed(file: &ContentFile, server: Option<&str>, minecraft: &str) -> bool {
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

pub(super) fn content_bundle_version(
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
pub(super) fn content_mods<'a>(manifest: &'a ContentManifest, server: &str, minecraft: &str) -> Vec<&'a ContentFile> {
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

fn manifest_cache_path() -> PathBuf {
  crate::common::get_game_dir().join("logs").join("manifest.cache.json")
}

pub(super) async fn fetch_content_manifest(app: &AppHandle, job: Option<Job>) -> Result<ContentManifest, String> {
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
pub(super) struct ContentState {
  #[serde(default)]
  pub(super) bundles: std::collections::HashMap<String, String>,
  #[serde(default)]
  files: std::collections::HashMap<String, FileStamp>,
}

pub(super) fn read_content_state(game_dir: &Path) -> ContentState {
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
pub(super) async fn sync_content(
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

fn catalog_cache_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("catalog.cache.json")
}

pub(super) async fn fetch_catalog(_app: &AppHandle, game_dir: &Path) -> Option<Catalog> {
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

pub(super) fn catalog_default(catalog: &Catalog) -> Option<String> {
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

pub(super) struct PlayTarget {
  pub(super) server: String,
  pub(super) runtime: RuntimeDescriptor,
  pub(super) pack: Option<String>,
  pub(super) client_mod: String,
}

/// Resolves the server id and its runtime in one catalog read.
///
/// `requested = None` means "the network default": that is what a click on Play
/// right after login sends. The API is the only source of truth; a missing
/// catalog is an error, not a silent fallback to another client version.
pub(super) async fn resolve_target(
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

pub(super) fn servers_state_path(game_dir: &Path) -> PathBuf {
  game_dir.join("logs").join("servers.state.json")
}

/// What is installed for one server, from the last successful prefetch/launch.
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct ServerInstall {
  pub(super) runtime: Option<String>,
  pub(super) minecraft: Option<String>,
  pub(super) bundle: Option<String>,
  pub(super) pack: Option<String>,
  pub(super) java_major: Option<u32>,
  pub(super) last_used: Option<u64>,
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct ServersState {
  #[serde(default)]
  pub(super) servers: std::collections::HashMap<String, ServerInstall>,
}

pub(super) fn record_server_install(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) {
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
pub(super) fn enforce_client_mod(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) -> Result<(), String> {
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
