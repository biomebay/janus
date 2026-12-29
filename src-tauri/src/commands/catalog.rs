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
  #[serde(default, rename = "clientMod")]
  pub(super) client_mod: Option<String>,
  #[serde(default)]
  pub(super) available: bool,
  #[serde(default)]
  pub(super) excluded: bool,
}

#[derive(Serialize, Deserialize)]
pub(super) struct ContentManifest {
  pub(super) files: Vec<ContentFile>,
  #[serde(default)]
  pub(super) bundles: std::collections::HashMap<String, BundleInfo>,
  /// Minimum `biomebay-client` mod version required before joining.
  #[serde(default, rename = "minClientVersion")]
  pub(super) min_client_version: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct BundleInfo {
  pub(super) version: String,
  #[serde(default)]
  #[allow(dead_code)]
  pub(super) files: Vec<String>,
  #[serde(default, rename = "minClientVersion")]
  pub(super) min_client_version: Option<String>,
}

#[derive(Serialize, Deserialize, Clone)]
pub(super) struct ContentFile {
  pub(super) path: String,
  pub(super) hash: String,
  pub(super) url: String,
  /// Bundle scope: omitted/base always, `server:<id>` only for that backend.
  #[serde(default)]
  pub(super) bundle: Option<String>,
  /// Client versions this file applies to; empty means the legacy 1.20.4 manifest.
  #[serde(default, deserialize_with = "string_or_list")]
  pub(super) minecraft: Vec<String>,
}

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

fn bundle_allowed(bundle: Option<&str>, server: Option<&str>) -> bool {
  match bundle {
    None | Some("") | Some("base") => true,
    Some(name) => match name.strip_prefix("server:") {
      Some(id) => server == Some(id),
      None => true,
    },
  }
}

/// Files without `minecraft` predate multi-version content and target 1.20.4.
pub(super) fn file_minecraft_allowed(file: &ContentFile, minecraft: &str) -> bool {
  if file.minecraft.is_empty() {
    return minecraft == "1.20.4";
  }

  file.minecraft.iter().any(|version| version == minecraft)
}

pub(super) fn content_file_allowed(file: &ContentFile, server: Option<&str>, minecraft: &str) -> bool {
  bundle_allowed(file.bundle.as_deref(), server) && file_minecraft_allowed(file, minecraft)
}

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

/// Mod jars for one launch: `content/mods/**` and legacy `mods/<server>/` are explicit;
/// legacy `mods/` base jars are auto-loaded by Fabric and must not be passed twice.
pub(super) fn content_mods<'a>(manifest: &'a ContentManifest, server: &str, minecraft: &str) -> Vec<&'a ContentFile> {
  manifest
    .files
    .iter()
    .filter(|file| content_file_allowed(file, Some(server), minecraft))
    .filter(|file| {
      crate::common::safe_content_path(&file.path)
        && file.path.ends_with(".jar")
        && (file.path.starts_with("content/mods/") || file.path.starts_with(&format!("mods/{server}/")))
    })
    .collect()
}

fn manifest_cache_path() -> PathBuf {
  crate::common::state_dir(&crate::common::get_game_dir()).join("manifest.cache.json")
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

fn content_state_path(game_dir: &Path, server: &str) -> PathBuf {
  crate::common::server_state_dir(game_dir, server).join("content.state.json")
}

#[derive(Serialize, Deserialize, Clone)]
pub(super) struct FileStamp {
  size: u64,
  mtime: u64,
  /// Manifest hash the local file was verified against. Older state files lack
  /// it, so those entries are re-hashed once instead of being trusted by stamp.
  #[serde(default)]
  hash: Option<String>,
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct ContentState {
  #[serde(default)]
  pub(super) bundles: std::collections::HashMap<String, String>,
  #[serde(default)]
  pub(super) files: std::collections::HashMap<String, FileStamp>,
}

pub(super) fn read_content_state(game_dir: &Path, server: &str) -> ContentState {
  let Ok(raw) = fs::read_to_string(content_state_path(game_dir, server)) else {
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

pub(super) fn write_content_state(game_dir: &Path, server: &str, state: &ContentState) {
  let path = content_state_path(game_dir, server);
  if let Some(parent) = path.parent() {
    let _ = fs::create_dir_all(parent);
  }

  if let Ok(raw) = serde_json::to_string_pretty(state) {
    let temp = path.with_extension("json.tmp");
    if fs::write(&temp, raw).is_ok() {
      let _ = crate::common::replace_file_atomic(&temp, &path);
    }
  }
}

fn backup_dir(game_dir: &Path, server: &str) -> PathBuf {
  crate::common::server_state_dir(game_dir, server).join("backup")
}

fn backup_files_dir(game_dir: &Path, server: &str) -> PathBuf {
  backup_dir(game_dir, server).join("files")
}

/// Keeps one pre-sync snapshot so a failed update can be rolled back.
fn begin_backup(game_dir: &Path, server: &str, previous: &ContentState) -> Result<(), String> {
  let dir = backup_dir(game_dir, server);
  if dir.exists() {
    fs::remove_dir_all(&dir).map_err(|e| e.to_string())?;
  }
  fs::create_dir_all(backup_files_dir(game_dir, server)).map_err(|e| e.to_string())?;
  let raw = serde_json::to_vec_pretty(previous).map_err(|e| e.to_string())?;
  fs::write(dir.join("content.state.json"), raw).map_err(|e| e.to_string())
}

fn clear_backup(game_dir: &Path, server: &str) {
  let dir = backup_dir(game_dir, server);
  if dir.exists() {
    let _ = fs::remove_dir_all(dir);
  }
}

fn backup_file(game_dir: &Path, server: &str, relative: &str, local: &Path) -> Result<(), String> {
  if !local.is_file() || !crate::common::safe_content_path(relative) {
    return Ok(());
  }

  let saved = backup_files_dir(game_dir, server).join(relative);
  if saved.is_file() {
    return Ok(());
  }

  if let Some(parent) = saved.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  if fs::hard_link(local, &saved).is_err() {
    fs::copy(local, &saved).map(|_| ()).map_err(|e| e.to_string())?;
  }

  Ok(())
}

fn replace_with_copy(source: &Path, target: &Path) -> Result<(), String> {
  if let Some(parent) = target.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  let staging = target.with_extension("restore");
  let _ = fs::remove_file(&staging);
  fs::copy(source, &staging).map_err(|e| e.to_string())?;
  crate::common::replace_file_atomic(&staging, target)
}

fn file_stamp(path: &Path) -> Option<FileStamp> {
  let meta = fs::metadata(path).ok()?;
  let mtime = meta
    .modified()
    .ok()?
    .duration_since(std::time::UNIX_EPOCH)
    .ok()?
    .as_secs();

  Some(FileStamp { size: meta.len(), mtime, hash: None })
}

fn is_base_bundle(bundle: Option<&str>) -> bool {
  matches!(bundle, None | Some("") | Some("base"))
}

async fn download_content_target(
  app: &AppHandle,
  file: &ContentFile,
  target: &Path,
  job: Job,
  sink: &Sink,
  stage: String,
  from: f64,
  to: f64,
) -> Result<(), String> {
  if let Some(parent) = target.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  let name = target
    .file_name()
    .map(|value| value.to_string_lossy().to_string())
    .unwrap_or_else(|| "content".into());
  let staging = target.with_file_name(format!(".{name}.download"));
  let partial = target.with_file_name(format!(".{name}.download.part"));
  let mut url = file.url.clone();
  let mut last_error = None;

  for attempt in 0..2 {
    let _ = fs::remove_file(&staging);
    let progress = Progress::new(app, sink.clone(), stage.clone(), from, to);
    let staging_path = staging.clone();
    let current_url = url.clone();
    let label = format!("{} {}", crate::tr!("Файл", "File"), file.path);

    match with_retry(app, &label, Some(job), || Box::pin(async {
      crate::common::download_file(&current_url, &staging_path, job, Some(&progress)).await
    }))
    .await
    {
      Ok(()) => {
        if crate::common::verify_sha256_async(staging.clone(), file.hash.clone()).await {
          crate::common::replace_file_atomic(&staging, target)?;
          let _ = fs::remove_file(&partial);
          return Ok(());
        }
        last_error = Some(format!("{}: {}", file.path, crate::tr!("хэш не совпал", "hash mismatch")));
        let _ = fs::remove_file(&staging);
        let _ = fs::remove_file(&partial);
      }
      Err(error) => {
        last_error = Some(error);
      }
    }

    if attempt == 0 {
      if let Ok(fresh) = fetch_content_manifest(app, Some(job)).await {
        if let Some(entry) = fresh.files.iter().find(|item| item.path == file.path) {
          url = entry.url.clone();
        }
      }
    }
  }

  Err(last_error.unwrap_or_else(|| format!("{}: {}", file.path, crate::tr!("хэш не совпал", "hash mismatch"))))
}

fn materialize_shared_file(source: &Path, target: &Path) -> Result<(), String> {
  if let Some(parent) = target.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  let name = target
    .file_name()
    .map(|value| value.to_string_lossy().to_string())
    .unwrap_or_else(|| "content".into());
  let staging = target.with_file_name(format!(".{name}.link"));
  let _ = fs::remove_file(&staging);

  let immutable_archive = target
    .extension()
    .is_some_and(|ext| ext == "jar" || ext == "zip");

  if !(immutable_archive && fs::hard_link(source, &staging).is_ok()) {
    fs::copy(source, &staging).map(|_| ()).map_err(|e| e.to_string())?;
  }

  crate::common::replace_file_atomic(&staging, target)
}

fn prune_empty_parents(start: Option<&Path>, stop: &Path) {
  let mut current = start;
  while let Some(dir) = current {
    if dir == stop || !dir.starts_with(stop) || fs::remove_dir(dir).is_err() {
      break;
    }
    current = dir.parent();
  }
}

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
  let server_dir = crate::common::layout_server(server);
  let server_game = crate::common::server_game_dir(game_dir, server_dir);
  fs::create_dir_all(&server_game).map_err(|e| e.to_string())?;
  let mut state = read_content_state(game_dir, server_dir);

  let files: Vec<ContentFile> = manifest
    .files
    .iter()
    // Client jar and Mojang libraries come from the version manifest, not the content bucket.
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
  begin_backup(game_dir, server_dir, &state)?;

  for (index, file) in files.iter().enumerate() {
    ensure_not_cancelled(job)?;

    let local = server_game.join(&file.path);
    let window_from = from + index as f64 * step;
    let window_to = from + (index + 1) as f64 * step;
    let stage = format!("{}: {}/{}", crate::tr!("Файлы", "Files"), index + 1, total);

    // Cheap check first: a file already verified against this manifest hash and
    // unchanged since (size + mtime) is not hashed again.
    if let Some(stamp) = state.files.get(&file.path) {
      if stamp.hash.as_deref() == Some(file.hash.as_str())
        && file_stamp(&local).is_some_and(|current| current.size == stamp.size && current.mtime == stamp.mtime)
      {
        sink.emit(app, stage, window_to);
        continue;
      }
    }

    if crate::common::verify_sha256_async(local.clone(), file.hash.clone()).await {
      if let Some(mut stamp) = file_stamp(&local) {
        stamp.hash = Some(file.hash.clone());
        state.files.insert(file.path.clone(), stamp);
      }
      sink.emit(app, stage, window_to);
      continue;
    }

    backup_file(game_dir, server_dir, &file.path, &local)?;

    if is_base_bundle(file.bundle.as_deref()) {
      let source = crate::common::shared_content_dir(game_dir).join(minecraft).join(&file.path);
      let source_ok = source.is_file()
        && crate::common::verify_sha256_async(source.clone(), file.hash.clone()).await;

      if !source_ok {
        if source.exists() {
          let _ = fs::remove_file(&source);
        }

        download_content_target(
          app,
          file,
          &source,
          job,
          sink,
          stage.clone(),
          window_from,
          window_to,
        )
        .await?;
      }

      materialize_shared_file(&source, &local)?;
    } else {
      download_content_target(
        app,
        file,
        &local,
        job,
        sink,
        stage.clone(),
        window_from,
        window_to,
      )
      .await?;
    }

    if let Some(mut stamp) = file_stamp(&local) {
      stamp.hash = Some(file.hash.clone());
      state.files.insert(file.path.clone(), stamp);
    }

    sink.emit(app, stage, window_to);
  }

  if let Some(missing) = files.iter().find(|file| !server_game.join(&file.path).is_file()) {
    return Err(format!("{}: {}", crate::tr!("Не установлен файл контента", "Content file is missing"), missing.path));
  }

  // Delta cleanup: files from the previous manifest disappear after a successful
  // sync (still snapshotted first so rollback can bring them back). Shared base
  // cache is pruned as well so old versions do not accumulate on disk.
  let expected_paths: std::collections::HashSet<&str> = files.iter().map(|file| file.path.as_str()).collect();
  let obsolete: Vec<String> = state
    .files
    .keys()
    .filter(|path| !expected_paths.contains(path.as_str()))
    .cloned()
    .collect();

  for relative in obsolete {
    if crate::common::safe_content_path(&relative) {
      let local = server_game.join(&relative);
      if local.is_file() {
        backup_file(game_dir, server_dir, &relative, &local)?;
        if fs::remove_file(&local).is_ok() {
          crate::diag::info(format!("removing old content: {relative}"));
          prune_empty_parents(local.parent(), &server_game);
        }
      }

      let shared = crate::common::shared_content_dir(game_dir).join(minecraft).join(&relative);
      if shared.is_file() {
        let _ = fs::remove_file(&shared);
        let shared_root = crate::common::shared_content_dir(game_dir).join(minecraft);
        prune_empty_parents(shared.parent(), &shared_root);
      }
    }
    state.files.remove(&relative);
  }

  let shared_root = crate::common::shared_content_dir(game_dir).join(minecraft);
  let expected_shared: std::collections::HashSet<&str> = files
    .iter()
    .filter(|file| is_base_bundle(file.bundle.as_deref()))
    .map(|file| file.path.as_str())
    .collect();
  let stale_shared: Vec<PathBuf> = walkdir::WalkDir::new(&shared_root)
    .into_iter()
    .filter_map(Result::ok)
    .filter(|entry| entry.file_type().is_file())
    .filter_map(|entry| {
      let relative = entry.path().strip_prefix(&shared_root).ok()?.to_string_lossy().replace('\\', "/");
      (!expected_shared.contains(relative.as_str())).then(|| entry.path().to_path_buf())
    })
    .collect();
  for path in stale_shared {
    if fs::remove_file(&path).is_ok() {
      prune_empty_parents(path.parent(), &shared_root);
    }
  }

  // Remove stray jars from auto-scanned `mods/` so Fabric never loads another runtime's mod.
  let known: std::collections::HashSet<&str> = files
    .iter()
    .filter(|file| file.path.starts_with("mods/"))
    .map(|file| file.path.as_str())
    .collect();

  for entry in walkdir::WalkDir::new(server_game.join("mods")) {
    let Ok(entry) = entry else { continue };
    let path = entry.path();

    if !path.is_file() || path.extension().map_or(true, |ext| ext != "jar") {
      continue;
    }

    let relative = path
      .strip_prefix(&server_game)
      .map(|p| p.to_string_lossy().replace('\\', "/"))
      .unwrap_or_default();

    if !known.contains(relative.as_str()) {
      crate::diag::info(format!("removing stale mod: {relative}"));
      let _ = backup_file(game_dir, server_dir, &relative, path);
      let _ = fs::remove_file(path);
    }
  }

  for name in content_bundle_names(server, minecraft) {
    if let Some(bundle) = manifest.bundles.get(&name) {
      state.bundles.insert(name, bundle.version.clone());
    }
  }

  state.files.retain(|path, _| server_game.join(path).is_file());
  write_content_state(game_dir, server_dir, &state);

  Ok(manifest)
}

fn catalog_cache_path(game_dir: &Path) -> PathBuf {
  crate::common::state_dir(game_dir).join("catalog.cache.json")
}

/// Remote catalog keys become directory names and hosts-file labels.
fn sanitize_catalog(catalog: Catalog) -> Catalog {
  let servers: std::collections::HashMap<String, CatalogServer> = catalog
    .servers
    .into_iter()
    .filter(|(id, _)| crate::common::valid_server_id(id))
    .collect();
  let default_server = catalog
    .default_server
    .filter(|id| crate::common::valid_server_id(id) && servers.contains_key(id));

  Catalog { default_server, servers }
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
      let catalog = sanitize_catalog(catalog);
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
        Some(sanitize_catalog(catalog))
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
    .filter(|server| crate::common::valid_server_id(server) && catalog.servers.contains_key(server))
    .or_else(|| {
      // Fall back to lobby/any listed server if the default disappeared.
      catalog
        .servers
        .keys()
        .filter(|server| crate::common::valid_server_id(server))
        .find(|server| server.as_str() == "lobby")
        .cloned()
        .or_else(|| {
          catalog
            .servers
            .keys()
            .find(|server| crate::common::valid_server_id(server))
            .cloned()
        })
    })
}

fn no_catalog_servers() -> String {
  crate::tr!("В каталоге нет доступных серверов", "The catalog has no servers").to_string()
}

pub(super) struct PlayTarget {
  pub(super) server: String,
  pub(super) runtime: RuntimeDescriptor,
  pub(super) client_mod: String,
}

/// Resolves the server and runtime from an already fetched catalog. Pure so
/// multi-version catalog behavior can be tested without network or a Tauri app.
pub(super) fn resolve_catalog_target(
  catalog: &Catalog,
  requested: Option<&str>,
) -> Result<PlayTarget, String> {
  let requested = requested.filter(|server| crate::common::valid_server_id(server));
  let server = match requested {
    Some(server) if catalog.servers.contains_key(server) => server.to_string(),
    Some(server) => {
      // UI list can lag after a server removal; fall back to the default.
      crate::diag::warn(format!("requested server {server} is not in the catalog, using the default"));
      catalog_default(catalog).ok_or_else(no_catalog_servers)?
    }
    None => catalog_default(catalog).ok_or_else(no_catalog_servers)?,
  };

  if !crate::common::valid_server_id(&server) {
    return Err(format!("{}: {server}", crate::tr!("Некорректный сервер", "Invalid server")));
  }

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
  let client_mod = entry
    .and_then(|entry| entry.client_mod.clone())
    .filter(|value| value == "optional")
    .unwrap_or_else(|| "required".to_string());

  Ok(PlayTarget { server, runtime, client_mod })
}

/// Resolves the server and runtime; `None` means the network default.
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

  resolve_catalog_target(&catalog, requested)
}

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

pub(super) fn record_server_install(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) {
  let path = crate::common::server_state_dir(game_dir, &target.server).join("server.json");

  let bundle = content_bundle_version(manifest, Some(&target.server), &target.runtime.minecraft);

  let state = ServerInstall {
    runtime: Some(target.runtime.key()),
    minecraft: Some(target.runtime.minecraft.clone()),
    bundle,
    pack: crate::pack::installed_pack_version(game_dir, Some(&target.server)),
    java_major: Some(target.runtime.java_major),
    last_used: std::time::SystemTime::now()
      .duration_since(std::time::UNIX_EPOCH)
      .ok()
      .map(|elapsed| elapsed.as_secs()),
  };

  if let Some(parent) = path.parent() {
    let _ = fs::create_dir_all(parent);
  }

  if let Ok(raw) = serde_json::to_vec_pretty(&state) {
    let _ = fs::write(path, raw);
  }
}

pub(super) fn effective_min_client_version(manifest: &ContentManifest, server: Option<&str>, minecraft: &str) -> Option<String> {
  content_bundle_names(server, minecraft)
    .iter()
    .find_map(|name| manifest.bundles.get(name).and_then(|bundle| bundle.min_client_version.clone()))
    .or_else(|| manifest.min_client_version.clone())
}

pub(super) fn client_mod_version(path: &str) -> Option<String> {
  let name = path.rsplit('/').next()?;
  let version = name.strip_prefix("biomebay-client-")?.strip_suffix(".jar")?;
  (!version.is_empty()).then(|| version.to_string())
}

pub(super) fn version_at_least(installed: &str, required: &str) -> bool {
  let parse = |value: &str| -> Vec<u64> {
    value
      .split('.')
      .map(|part| {
        part
          .chars()
          .take_while(char::is_ascii_digit)
          .collect::<String>()
          .parse::<u64>()
          .unwrap_or(0)
      })
      .collect()
  };

  let left = parse(installed);
  let right = parse(required);
  let len = left.len().max(right.len());

  for index in 0..len {
    let a = left.get(index).copied().unwrap_or(0);
    let b = right.get(index).copied().unwrap_or(0);
    if a != b {
      return a > b;
    }
  }

  true
}

fn check_min_client_version(
  manifest: &ContentManifest,
  target: &PlayTarget,
  installed_path: &str,
) -> Result<(), String> {
  let Some(required) = effective_min_client_version(manifest, Some(&target.server), &target.runtime.minecraft) else {
    return Ok(());
  };

  let installed_version = client_mod_version(installed_path);

  if installed_version.as_deref().is_none_or(|version| !version_at_least(version, &required)) {
    let installed_label = installed_version.unwrap_or_else(|| "unknown".to_string());
    return Err(format!(
      "{} ({}: {} {installed_label}, {} {required})",
      crate::tr!(
        "Клиентский мод устарел - обновите сервер в лаунчере",
        "The client mod is outdated - update this server in the launcher"
      ),
      target.server,
      crate::tr!("установлен", "installed"),
      crate::tr!("требуется", "required")
    ));
  }

  Ok(())
}

/// True for the shared Biomebay client jar installed directly in `mods/`.
pub(super) fn is_client_mod_file(file: &ContentFile) -> bool {
  file.path.starts_with("mods/")
    && file.path.ends_with(".jar")
    && file.path.strip_prefix("mods/").is_some_and(|rest| !rest.contains('/'))
    && matches!(file.bundle.as_deref(), None | Some("") | Some("base"))
    && crate::common::safe_content_path(&file.path)
    && file.path.rsplit('/').next().is_some_and(|name| name.starts_with("biomebay-client"))
}

/// Required client mod must exist, match this runtime's version and satisfy
/// the manifest's minimum `biomebay-client` version.
pub(super) fn enforce_client_mod(game_dir: &Path, target: &PlayTarget, manifest: &ContentManifest) -> Result<(), String> {
  if target.client_mod != "required" {
    return Ok(());
  }

  let server_game = crate::common::server_game_dir(game_dir, &target.server);
  // `client_mod: required` means the Biomebay mod, not any base jar like fabric-api.
  let base_jar = |file: &ContentFile| is_client_mod_file(file);

  let matches_runtime = |file: &ContentFile| {
    base_jar(file)
      && file_minecraft_allowed(file, &target.runtime.minecraft)
      && server_game.join(&file.path).is_file()
  };

  if crate::common::dev_client_mod_override_enabled() {
    let Some(installed) = crate::common::dev_client_mod_installed(game_dir, &target.server) else {
      return Err(format!(
        "{}: {}",
        crate::tr!(
          "Клиентский мод из BIOMEBAY_DEV_CLIENT_MOD не найден",
          "The BIOMEBAY_DEV_CLIENT_MOD client mod is missing"
        ),
        target.server
      ));
    };

    let relative = installed
      .strip_prefix(&server_game)
      .map(|path| path.to_string_lossy().replace('\\', "/"))
      .unwrap_or_else(|_| installed.to_string_lossy().to_string());
    check_min_client_version(manifest, target, &relative)?;
    return Ok(());
  }

  if let Some(installed) = manifest.files.iter().find(|file| matches_runtime(file)) {
    check_min_client_version(manifest, target, &installed.path)?;
    return Ok(());
  }

  let installed_other_version = manifest
    .files
    .iter()
    .any(|file| base_jar(file) && server_game.join(&file.path).is_file());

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

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepairReport {
  checked: usize,
  repaired: usize,
  removed: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RollbackReport {
  restored: usize,
  removed: usize,
}

fn game_running_error() -> String {
  crate::tr!("Закройте игру перед обслуживанием файлов", "Close the game before servicing files").to_string()
}

/// Re-hashes all managed content for a server and reinstalls corrupted or stale files.
#[tauri::command]
pub async fn repair_server(app: AppHandle, server: Option<String>) -> Result<RepairReport, String> {
  if crate::commands::running_pid().is_some() {
    return Err(game_running_error());
  }

  let game_dir = crate::common::get_game_dir();
  let target = resolve_target(&app, &game_dir, server.as_deref()).await?;
  let server_id = target.server.clone();
  let minecraft = target.runtime.minecraft.clone();
  let server_game = crate::common::server_game_dir(&game_dir, &server_id);

  // A repair wins over background prefetch just like a launch does.
  crate::common::Job::Prefetch.request();
  let job = crate::common::Job::Play;
  job.reset();

  let _install = super::install::install_lock().lock().await;
  if crate::commands::running_pid().is_some() {
    return Err(game_running_error());
  }

  let manifest = fetch_content_manifest(&app, Some(job)).await?;
  let files: Vec<&ContentFile> = manifest
    .files
    .iter()
    .filter(|file| !file.path.starts_with("libraries/") && file.path != "client.jar")
    .filter(|file| content_file_allowed(file, Some(&server_id), &minecraft))
    .filter(|file| crate::common::safe_content_path(&file.path))
    .collect();

  let sink = Sink::Event("repair-progress");
  sink.emit(&app, crate::tr!("Проверка хэшей…", "Checking hashes…"), 0.0);

  let mut repaired = 0usize;
  let checked = files.len();

  for file in &files {
    let local = server_game.join(&file.path);
    let local_ok = local.is_file()
      && crate::common::verify_sha256_async(local.clone(), file.hash.clone()).await;

    if local_ok {
      if is_base_bundle(file.bundle.as_deref()) {
        let source = crate::common::shared_content_dir(&game_dir).join(&minecraft).join(&file.path);
        if source.is_file()
          && !crate::common::verify_sha256_async(source.clone(), file.hash.clone()).await
        {
          let _ = fs::remove_file(&source);
        }
      }
      continue;
    }

    if local.exists() {
      let _ = fs::remove_file(&local);
    }

    if is_base_bundle(file.bundle.as_deref()) {
      let source = crate::common::shared_content_dir(&game_dir).join(&minecraft).join(&file.path);
      if source.is_file()
        && !crate::common::verify_sha256_async(source.clone(), file.hash.clone()).await
      {
        let _ = fs::remove_file(&source);
      }
    }

    repaired += 1;
  }

  // Managed files from a previous manifest that are no longer part of this server.
  let expected: std::collections::HashSet<&str> = files.iter().map(|file| file.path.as_str()).collect();
  let previous_state = read_content_state(&game_dir, &server_id);
  let mut removed = 0usize;

  for path in previous_state.files.keys() {
    if expected.contains(path.as_str()) || !crate::common::safe_content_path(path) {
      continue;
    }
    let local = server_game.join(path);
    if local.is_file() && fs::remove_file(&local).is_ok() {
      removed += 1;
    }
  }

  let content = sync_content(&app, &game_dir, Some(&server_id), &minecraft, job, &sink, 0.0, 96.0).await?;
  crate::common::apply_dev_client_mod(&game_dir, &server_id)?;
  enforce_client_mod(&game_dir, &target, &content)?;
  ensure_pack_enabled_safe(Some(&server_id));
  let _ = crate::pack::adopt_synced_pack(&app, Some(&server_id)).await;

  crate::diag::info(format!(
    "repair: server={server_id} checked={checked} repaired={repaired} removed={removed}"
  ));

  Ok(RepairReport { checked, repaired, removed })
}

fn ensure_pack_enabled_safe(server: Option<&str>) {
  if let Err(error) = crate::pack::ensure_pack_enabled(server) {
    crate::diag::warn(format!("pack enable after service failed: {error}"));
  }
}

/// Restores the snapshot taken before the last successful content sync.
#[tauri::command]
pub async fn rollback_server(app: AppHandle, server: Option<String>) -> Result<RollbackReport, String> {
  if crate::commands::running_pid().is_some() {
    return Err(game_running_error());
  }

  let game_dir = crate::common::get_game_dir();
  let target = resolve_target(&app, &game_dir, server.as_deref()).await?;
  let server_id = target.server;

  crate::common::Job::Prefetch.request();
  let _install = super::install::install_lock().lock().await;
  if crate::commands::running_pid().is_some() {
    return Err(game_running_error());
  }

  let backup = backup_dir(&game_dir, &server_id);
  let raw = fs::read_to_string(backup.join("content.state.json")).map_err(|_| {
    crate::tr!("Нет точки отката для этого сервера", "There is no rollback point for this server").to_string()
  })?;
  let previous: ContentState =
    serde_json::from_str(&raw).map_err(|e| format!("{}: {e}", crate::tr!("Откат повреждён", "Rollback is corrupt")))?;

  let current = read_content_state(&game_dir, &server_id);
  let server_game = crate::common::server_game_dir(&game_dir, &server_id);
  let saved = backup.join("files");
  let mut restored = 0usize;
  let mut saved_paths = std::collections::HashSet::new();

  if saved.is_dir() {
    for entry in walkdir::WalkDir::new(&saved).into_iter().filter_map(Result::ok) {
      if !entry.file_type().is_file() {
        continue;
      }
      let Ok(relative) = entry.path().strip_prefix(&saved) else { continue };
      let relative = relative.to_string_lossy().replace('\\', "/");
      if !crate::common::safe_content_path(&relative) {
        continue;
      }
      replace_with_copy(entry.path(), &server_game.join(&relative))?;
      saved_paths.insert(relative);
      restored += 1;
    }
  }

  let mut removed = 0usize;
  for path in current.files.keys() {
    if previous.files.contains_key(path)
      || saved_paths.contains(path)
      || !crate::common::safe_content_path(path)
    {
      continue;
    }
    let local = server_game.join(path);
    if local.is_file() && fs::remove_file(&local).is_ok() {
      removed += 1;
    }
  }

  write_content_state(&game_dir, &server_id, &previous);
  clear_backup(&game_dir, &server_id);
  ensure_pack_enabled_safe(Some(&server_id));
  let _ = crate::pack::adopt_synced_pack(&app, Some(&server_id)).await;

  crate::diag::info(format!("rollback: server={server_id} restored={restored} removed={removed}"));

  Ok(RollbackReport { restored, removed })
}
