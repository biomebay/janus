//! Client, loader, library, asset and authlib installers.

use crate::common::{ensure_not_cancelled, read_json, Job, Progress, Sink};
use crate::mojang::{
  artifact_path, library_allowed, native_artifact, AssetIndexFile, VersionManifest,
};
use crate::retry::{download_verified, emit, with_retry};
use crate::runtime::{LoaderProfile, RuntimeDescriptor, RuntimePaths, VersionIndex};
use futures_util::StreamExt;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::AppHandle;

const VERSION_INDEX_URL: &str =
  "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

/// Client-side Yggdrasil agent jar (`-javaagent`).
const AUTHLIB_VERSION: &str = "1.2.8";
const AUTHLIB_SHA1: &str = "0e0e66d8a4f91a26f33b9c09f5cdffce4a11f0b8";
const AUTHLIB_URL: &str =
  "https://github.com/yushijinhun/authlib-injector/releases/download/v1.2.8/authlib-injector-1.2.8.jar";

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

pub(super) async fn install_client(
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

  // Reuse the stored manifest offline; a truncated jar still fails the hash check.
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

  // Store the descriptor next to the installed files for cleanup and diagnostics.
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

fn version_cache_path(game_dir: &Path) -> PathBuf {
  crate::common::state_dir(game_dir).join("versions.cache.json")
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

/// Loader profile and dependencies; Forge/NeoForge are rejected with a clear error.
pub(super) async fn install_loader(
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
    let path = crate::common::shared_libraries_dir(game_dir).join(&relative);

    if path.exists() {
      continue;
    }

    let base = library.url.clone().unwrap_or_else(|| "https://maven.fabricmc.net/".to_string());
    let url = format!("{}/{relative}", base.trim_end_matches('/'));

    download_verified(app, &url, &path, job, None, None).await?;
  }

  Ok(Some(profile))
}

pub(super) async fn install_authlib(app: &AppHandle, game_dir: &Path, job: Job) -> Result<PathBuf, String> {
  let path = crate::common::shared_libraries_dir(game_dir).join(format!("authlib-injector-{AUTHLIB_VERSION}.jar"));

  if path.is_file() {
    // Never load a local jar just because it has the expected name.
    if crate::common::verify_sha1_async(path.clone(), AUTHLIB_SHA1.to_string()).await {
      return Ok(path);
    }

    let _ = fs::remove_file(&path);
  }

  emit(app, crate::tr!("Подготовка авторизации…", "Preparing authentication…"), 16.0);
  download_verified(app, AUTHLIB_URL, &path, job, Some(AUTHLIB_SHA1), None).await?;

  Ok(path)
}

/// Mojang libraries and natives; jars are shared, natives are runtime-local.
pub(super) async fn install_libraries(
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
        let path = crate::common::shared_libraries_dir(game_dir).join(&relative);
        jars.push((artifact.url.clone(), path, artifact.sha1.clone()));
      }
    }

    if let Some(native) = native_artifact(library) {
      if let Some(relative) = artifact_path(library, native) {
        let path = crate::common::shared_libraries_dir(game_dir).join(&relative);
        natives.push((native.url.clone(), path, library.name.clone(), native.sha1.clone()));
      }
    }
  }

  let total = jars.len() + len_safe(&natives);

  for (index, (url, path, sha1)) in jars.iter().enumerate() {
    ensure_not_cancelled(job)?;

    // Trust an existing jar only when its hash matches.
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

const MAX_SKIPPED_ASSETS: usize = 5;

/// Asset objects are tiny and latency-bound, so fetch them in parallel.
const ASSET_CONCURRENCY: usize = 32;

pub(super) async fn install_assets(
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

  let index_path = crate::common::shared_assets_dir(game_dir)
    .join("indexes")
    .join(format!("{}.json", index.id));

  // Asset index is immutable per version; reuse the cached copy on hash match.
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

  let mut done = 0usize;
  let mut pending: Vec<String> = Vec::with_capacity(parsed.objects.len());

  for object in parsed.objects.values() {
    // Malformed network hashes must not panic: `panic = "abort"` would kill the launcher.
    if !valid_sha1(&object.hash) {
      return Err(format!(
        "{}: {}",
        crate::tr!("Битый индекс ассетов", "Malformed asset index"),
        object.hash
      ));
    }

    let path = crate::common::shared_assets_dir(game_dir)
      .join("objects")
      .join(&object.hash[..2])
      .join(&object.hash);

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
    let path = crate::common::shared_assets_dir(game_dir)
      .join("objects")
      .join(prefix)
      .join(&hash);

    // CDN paths use the full hash; disk keeps the classic prefix/hash layout.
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

/// Classpath for one runtime only; never walk the shared `libraries/` cache.
pub(super) fn build_classpath(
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

    let path = crate::common::shared_libraries_dir(game_dir).join(&relative);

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

fn valid_sha1(value: &str) -> bool {
  value.len() == 40 && value.chars().all(|c| c.is_ascii_hexdigit())
}

/// Asset index ids become file names under `assets/indexes/`.
fn valid_asset_id(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 64
    && value
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

/// Serializes installs across prefetch and launch.
pub(super) fn install_lock() -> &'static tokio::sync::Mutex<()> {
  static LOCK: std::sync::OnceLock<tokio::sync::Mutex<()>> = std::sync::OnceLock::new();
  LOCK.get_or_init(|| tokio::sync::Mutex::new(()))
}
