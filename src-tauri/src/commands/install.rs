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

fn valid_coordinate_part(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 128
    && !value.contains("..")
    && value
      .chars()
      .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-' | '+'))
}

fn maven_path(name: &str) -> Option<String> {
  let mut parts = name.split(':');
  let group = parts.next()?;
  let artifact = parts.next()?;
  let version = parts.next()?;
  let classifier = parts.next();

  if parts.next().is_some()
    || !group.split('.').all(valid_coordinate_part)
    || !valid_coordinate_part(artifact)
    || !valid_coordinate_part(version)
    || classifier.is_some_and(|value| !valid_coordinate_part(value))
  {
    return None;
  }

  let file = match classifier {
    Some(classifier) => format!("{artifact}-{version}-{classifier}.jar"),
    None => format!("{artifact}-{version}.jar"),
  };
  let relative = format!("{}/{}/{}/{}", group.replace('.', "/"), artifact, version, file);

  crate::common::safe_content_path(&relative).then_some(relative)
}

fn valid_main_class(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 256
    && !value.starts_with('.')
    && value
      .chars()
      .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '$'))
}

fn require_sha1(value: Option<&str>, label: &str) -> Result<String, String> {
  let Some(value) = value else {
    return Err(format!(
      "{}: {label}",
      crate::tr!("Нет контрольной суммы SHA-1", "Missing SHA-1 checksum")
    ));
  };
  if !valid_sha1(value) {
    return Err(format!(
      "{}: {label}",
      crate::tr!("Некорректная контрольная сумма SHA-1", "Invalid SHA-1 checksum")
    ));
  }

  Ok(value.to_ascii_lowercase())
}

async fn fetch_sha1_sidecar(app: &AppHandle, url: &str, job: Job) -> Result<String, String> {
  let text = with_retry(
    app,
    crate::tr!("Контрольная сумма библиотеки", "Library checksum"),
    Some(job),
    || {
      let url = url.to_string();
      Box::pin(async move {
        let response = crate::common::http_get(&url).await?;
        response
          .error_for_status()
          .map_err(|e| e.to_string())?
          .text()
          .await
          .map_err(|e| e.to_string())
      })
    },
  )
  .await?;
  let hash = text.split_whitespace().next().unwrap_or("").trim();

  if !valid_sha1(hash) {
    return Err(format!(
      "{}: {url}",
      crate::tr!("Некорректная контрольная сумма библиотеки", "Invalid library checksum")
    ));
  }

  Ok(hash.to_ascii_lowercase())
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
      Some(expected) if valid_sha1(expected) => {
        paths.client.exists()
          && crate::common::verify_sha1_async(paths.client.clone(), expected.to_string()).await
      }
      _ => false,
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

  let expected_manifest_sha1 = require_sha1(entry.sha1.as_deref(), &runtime.minecraft)?;

  if !sha1_matches(text.as_bytes(), &expected_manifest_sha1) {
    return Err(format!(
      "{}: {}",
      crate::tr!("Манифест версии повреждён", "Version manifest is corrupt"),
      runtime.minecraft
    ));
  }

  fs::write(&paths.version_json, &text).map_err(|e| e.to_string())?;
  let manifest: VersionManifest = read_json(&paths.version_json)
    .map_err(|e| format!("{}: {e}", crate::tr!("Манифест версии", "Version manifest")))?;

  let artifact = &manifest.downloads.client;
  let expected_client_sha1 = require_sha1(artifact.sha1.as_deref(), &runtime.minecraft)?;
  let client_ready = paths.client.exists()
    && crate::common::verify_sha1_async(paths.client.clone(), expected_client_sha1.clone()).await;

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
      Some(expected_client_sha1.as_str()),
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
        Err(error) => {
          return Err(format!(
            "{} ({} {} / Minecraft {}): {error}",
            crate::tr!(
              "Не удалось загрузить профиль загрузчика",
              "Could not load the loader profile"
            ),
            runtime.loader,
            version,
            runtime.minecraft
          ))
        }
      };

      fs::write(&paths.loader_json, serde_json::to_vec_pretty(&profile).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
      profile
    }
  };

  if !valid_main_class(&profile.main_class) {
    return Err(format!(
      "{}: {}",
      crate::tr!("Некорректный main class загрузчика", "Invalid loader main class"),
      profile.main_class
    ));
  }

  let mut profile = profile;
  let mut profile_changed = false;
  let total = profile.libraries.len().max(1);

  for index in 0..profile.libraries.len() {
    ensure_not_cancelled(job)?;
    sink.emit(
      app,
      format!("Loader: {}/{total}", index + 1),
      from + ((index + 1) as f64 / total as f64) * (to - from),
    );

    let library = profile.libraries[index].clone();
    let relative = maven_path(&library.name).ok_or_else(|| {
      format!(
        "{}: {}",
        crate::tr!("Некорректное имя библиотеки", "Invalid library name"),
        library.name
      )
    })?;
    let path = crate::common::shared_libraries_dir(game_dir).join(&relative);
    let base = library
      .url
      .clone()
      .unwrap_or_else(|| "https://maven.fabricmc.net/".to_string());

    if !base.starts_with("https://") {
      return Err(format!(
        "{}: {}",
        crate::tr!("Некорректный URL библиотеки", "Invalid library URL"),
        base
      ));
    }

    let url = format!("{}/{relative}", base.trim_end_matches('/'));
    let expected = match library.sha1.as_deref() {
      Some(value) => require_sha1(Some(value), &library.name)?,
      None => {
        let hash = fetch_sha1_sidecar(app, &format!("{url}.sha1"), job).await?;
        profile.libraries[index].sha1 = Some(hash.clone());
        profile_changed = true;
        hash
      }
    };

    if path.exists() {
      if crate::common::verify_sha1_async(path.clone(), expected.clone()).await {
        continue;
      }

      let _ = fs::remove_file(&path);
    }

    download_verified(app, &url, &path, job, Some(&expected), None).await?;
  }

  if profile_changed {
    fs::write(
      &paths.loader_json,
      serde_json::to_vec_pretty(&profile).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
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

  let mut jars: Vec<(String, PathBuf, String)> = Vec::new();
  let mut natives: Vec<(String, PathBuf, String, String)> = Vec::new();

  for library in manifest.libraries.iter().filter(|library| library_allowed(library)) {
    if let Some(artifact) = &library.downloads.artifact {
      if let Some(relative) = artifact_path(library, artifact) {
        let path = crate::common::shared_libraries_dir(game_dir).join(&relative);
        let sha1 = require_sha1(artifact.sha1.as_deref(), &library.name)?;
        jars.push((artifact.url.clone(), path, sha1));
      }
    }

    if let Some(native) = native_artifact(library) {
      if let Some(relative) = artifact_path(library, native) {
        let path = crate::common::shared_libraries_dir(game_dir).join(&relative);
        let sha1 = require_sha1(native.sha1.as_deref(), &library.name)?;
        natives.push((native.url.clone(), path, library.name.clone(), sha1));
      }
    }
  }

  let total = jars.len() + len_safe(&natives);

  for (index, (url, path, sha1)) in jars.iter().enumerate() {
    ensure_not_cancelled(job)?;

    // Trust an existing jar only when its hash matches.
    if path.exists() {
      if crate::common::verify_sha1(path, sha1) {
        continue;
      }

      let _ = fs::remove_file(path);
    }

    download_verified(app, url, path, job, Some(sha1.as_str()), None).await?;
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
      if crate::common::verify_sha1(path, sha1) {
        extract_natives(path, natives_dir).map_err(|e| format!("{} {name}: {e}", crate::tr!("Нативы", "Natives")))?;
        continue;
      }

      let _ = fs::remove_file(path);
    }

    download_verified(app, url, path, job, Some(sha1.as_str()), None).await?;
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
  let expected_index_sha1 = require_sha1(index.sha1.as_deref(), &index.id)?;

  // Asset index is immutable per version; reuse the cached copy on hash match.
  let cached = index_path.is_file()
    && crate::common::verify_sha1_async(index_path.clone(), expected_index_sha1.clone()).await;

  let text = if cached {
    fs::read_to_string(&index_path).map_err(|e| e.to_string())?
  } else {
    let text = with_retry(app, crate::tr!("Индекс ассетов", "Asset index"), Some(job), || Box::pin(async {
      let response = crate::common::http_get(&index.url).await?;
      response.error_for_status().map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string())
    }))
    .await?;

    if !sha1_matches(text.as_bytes(), &expected_index_sha1) {
      return Err(format!(
        "{}: {}",
        crate::tr!("Индекс ассетов повреждён", "Asset index is corrupt"),
        index.id
      ));
    }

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
    if !crate::common::safe_content_path(&relative) {
      return Err(format!(
        "{}: {relative}",
        crate::tr!("Некорректный путь библиотеки", "Invalid library path")
      ));
    }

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
      let relative = artifact_path(library, artifact).ok_or_else(|| {
        format!(
          "{}: {}",
          crate::tr!("Некорректный путь библиотеки", "Invalid library path"),
          library.name
        )
      })?;
      push(relative, &mut entries)?;
    }
  }

  if let Some(profile) = loader {
    for library in &profile.libraries {
      let relative = maven_path(&library.name).ok_or_else(|| {
        format!(
          "{}: {}",
          crate::tr!("Некорректное имя библиотеки", "Invalid library name"),
          library.name
        )
      })?;
      push(relative, &mut entries)?;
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

#[cfg(test)]
mod tests {
  use super::{maven_path, require_sha1, valid_main_class};

  #[test]
  fn loader_library_paths_stay_inside_the_library_cache() {
    assert_eq!(
      maven_path("org.ow2.asm:asm:9.8").as_deref(),
      Some("org/ow2/asm/asm/9.8/asm-9.8.jar")
    );
    assert_eq!(
      maven_path("org.example:lib:1.0:classifier").as_deref(),
      Some("org/example/lib/1.0/lib-1.0-classifier.jar")
    );
    assert!(maven_path("/tmp/evil:lib:1.0").is_none());
    assert!(maven_path("org.example:../../evil:1.0").is_none());
    assert!(maven_path("org.example:lib:../1.0").is_none());
    assert!(maven_path("org.example:lib:1.0:classifier:extra").is_none());
  }

  #[test]
  fn loader_main_class_and_sha1_are_validated() {
    assert!(valid_main_class("net.fabricmc.loader.impl.launch.knot.KnotClient"));
    assert!(!valid_main_class("-XX:+UseSerialGC"));

    assert!(require_sha1(None, "lib").is_err());
    assert!(require_sha1(Some("not-a-sha1"), "lib").is_err());
    assert_eq!(
      require_sha1(Some(&"A".repeat(40)), "lib").unwrap(),
      "a".repeat(40)
    );
  }
}
