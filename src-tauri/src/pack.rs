use crate::common::{download_file, get_game_dir, verify_sha256, Progress};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

/// API-hosted manifest with presigned URLs; the bucket stays private.
pub(crate) fn content_manifest_url() -> String {
  format!("{}/static/manifest", crate::auth::api_base())
}

const PACK_PREFIX: &str = "resourcepacks/";
const BASE_PACK: &str = "generated.zip";
// Minecraft stores the enabled resource-pack list as a JSON string array.
fn resource_packs_line(entries: &[String]) -> String {
  format!(
    "resourcePacks:{}",
    serde_json::to_string(entries).unwrap_or_else(|_| "[]".to_string())
  )
}

/// Enabled resource-pack entries from `options.txt` (`file/<name>`, `fabric`, ...).
pub(crate) fn resource_packs(server: Option<&str>) -> Vec<String> {
  let root = get_game_dir();
  let game_dir = crate::common::server_game_dir(&root, crate::common::layout_server(server));
  let content = fs::read_to_string(game_dir.join("options.txt")).unwrap_or_default();

  content
    .lines()
    .find_map(|line| line.strip_prefix("resourcePacks:"))
    .and_then(|value| serde_json::from_str::<Vec<String>>(value).ok())
    .unwrap_or_default()
}

/// Writes the enabled pack list while preserving every other `options.txt` line.
pub(crate) fn set_resource_packs(server: Option<&str>, entries: &[String]) -> Result<(), String> {
  let root = get_game_dir();
  let game_dir = crate::common::server_game_dir(&root, crate::common::layout_server(server));
  let path = game_dir.join("options.txt");
  let content = fs::read_to_string(&path).unwrap_or_default();
  let mut lines: Vec<String> = content
    .lines()
    .filter(|line| !line.starts_with("resourcePacks:"))
    .map(str::to_string)
    .collect();
  lines.push(resource_packs_line(entries));

  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  fs::write(&path, format!("{}\n", lines.join("\n"))).map_err(|e| e.to_string())
}

pub(crate) fn managed_pack_name(server: Option<&str>) -> String {
  pack_name(server)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackMeta {
  pub url: String,
  pub sha256: String,
  #[serde(default)]
  pub size: Option<u64>,
  pub version: String,
  /// Unix seconds when the pack was installed locally, for the UI tooltip.
  #[serde(default)]
  pub installed_at: Option<u64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase", tag = "status")]
pub enum PackCheckState {
  Current { meta: PackMeta },
  Outdated {
    remote: PackMeta,
    current_version: Option<String>,
    current_installed_at: Option<u64>,
  },
}

#[derive(Deserialize)]
struct ApiEnvelope<T> {
  data: T,
}

#[derive(Deserialize)]
pub(crate) struct Manifest {
  pub files: Vec<FileInfo>,
}

#[derive(Deserialize, Clone)]
pub(crate) struct FileInfo {
  pub path: String,
  pub hash: String,
  pub url: String,
}

fn resources_dir(server: Option<&str>) -> PathBuf {
  let root = get_game_dir();
  crate::common::server_game_dir(&root, crate::common::layout_server(server)).join("resourcepacks")
}

/// Per-server packs are `<server>.zip`; the base pack keeps its old name.
fn pack_name(server: Option<&str>) -> String {
  match server {
    Some(id) if !id.is_empty() => format!("{id}.zip"),
    _ => BASE_PACK.to_string(),
  }
}

fn meta_path_in(root: &Path, server: Option<&str>, name: &str) -> PathBuf {
  let state_dir = crate::common::server_state_dir(root, crate::common::layout_server(server));
  let stem = name.strip_suffix(".zip").unwrap_or(name);

  if stem == "generated" {
    state_dir.join("pack.meta.json")
  } else {
    state_dir.join(format!("pack.meta.{stem}.json"))
  }
}

fn meta_path(server: Option<&str>, name: &str) -> PathBuf {
  meta_path_in(&get_game_dir(), server, name)
}

/// Version string recorded for the managed pack installed for a server, if any.
pub(crate) fn installed_pack_version(game_dir: &Path, server: Option<&str>) -> Option<String> {
  let name = pack_name(server);
  read_meta(&meta_path_in(game_dir, server, &name)).map(|meta| meta.version)
}

fn read_meta(path: &std::path::Path) -> Option<PackMeta> {
  fs::read_to_string(path)
    .ok()
    .and_then(|raw| serde_json::from_str(&raw).ok())
}

async fn fetch_manifest(app: &AppHandle) -> Result<Manifest, String> {
  crate::retry::with_retry(app, crate::tr!("Манифест контента", "Content manifest"), Some(crate::common::Job::Pack), || Box::pin(async {
    let response = crate::common::http_get(&content_manifest_url()).await?;

    if response.status().as_u16() == 401 {
      let _ = crate::auth::delete_token();
      return Err(crate::tr!("Сессия истекла, войдите заново", "Session expired, please sign in again").to_string());
    }

    response
      .error_for_status()
      .map_err(|e| e.to_string())?
      .json::<ApiEnvelope<Manifest>>()
      .await
      .map(|envelope| envelope.data)
      .map_err(|e| format!("{}: {e}", crate::tr!("Манифест контента", "Content manifest")))
  }))
  .await
}

async fn resolve_remote_meta(app: &AppHandle, server: Option<&str>) -> Result<(String, PackMeta), String> {
  let manifest = fetch_manifest(app).await?;

  let wanted = format!("{PACK_PREFIX}{}", pack_name(server));
  let fallback = format!("{PACK_PREFIX}{BASE_PACK}");

  let path = manifest
    .files
    .iter()
    .find(|file| file.path == wanted)
    .map(|file| file.path.clone())
    .or_else(|| {
      manifest
        .files
        .iter()
        .find(|file| file.path == fallback)
        .map(|file| file.path.clone())
    })
    .ok_or(crate::tr!("Манифест не содержит ресурс-пак", "Manifest has no resource pack"))?;

  let entry = manifest
    .files
    .into_iter()
    .find(|file| file.path == path)
    .ok_or(crate::tr!("Манифест не содержит ресурс-пак", "Manifest has no resource pack"))?;

  let name = entry.path.trim_start_matches(PACK_PREFIX).to_string();

  // The manifest name must stay a single file directly under resourcepacks/.
  if !crate::common::safe_content_path(&name) || name.contains('/') {
    return Err(crate::tr!("Некорректное имя ресурс-пака", "Invalid resource pack name").to_string());
  }

  let version: String = entry.hash.chars().take(8).collect();

  Ok((
    name,
    PackMeta {
      url: entry.url,
      sha256: entry.hash,
      size: None,
      version,
      installed_at: None,
    },
  ))
}

/// Registers the managed server pack in `options.txt` without dropping user
/// packs, `fabric` or `vanilla` entries that are still installed.
pub fn ensure_pack_enabled(server: Option<&str>) -> Result<(), String> {
  let dir = resources_dir(server);
  let preferred = pack_name(server);

  let name = if dir.join(&preferred).exists() {
    preferred
  } else if dir.join(BASE_PACK).exists() {
    BASE_PACK.to_string()
  } else {
    return Ok(());
  };

  let mut entries = resource_packs(server);
  entries.retain(|entry| {
    if let Some(file) = entry.strip_prefix("file/") {
      crate::common::safe_content_path(file) && dir.join(file).exists()
    } else {
      !entry.is_empty()
    }
  });

  let managed = format!("file/{name}");
  if !entries.iter().any(|entry| entry == &managed) {
    entries.push(managed);
  }

  set_resource_packs(server, &entries)
}

/// Records pack meta after content sync so `pack_check` does not report it outdated.
pub async fn adopt_synced_pack(app: &AppHandle, server: Option<&str>) -> Result<(), String> {
  let (name, remote) = resolve_remote_meta(app, server).await?;
  let target = resources_dir(server).join(&name);

  if !target.is_file() || !verify_sha256(&target, &remote.sha256) {
    return Ok(());
  }

  let meta_path = meta_path(server, &name);

  if read_meta(&meta_path).is_some_and(|installed| installed.sha256 == remote.sha256) {
    return Ok(());
  }

  let mut meta = remote;
  meta.installed_at = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .ok()
    .map(|elapsed| elapsed.as_secs());

  if let Some(parent) = meta_path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  fs::write(
    meta_path,
    serde_json::to_string(&meta).map_err(|e| e.to_string())?,
  )
  .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pack_check(app: AppHandle, server: Option<String>) -> Result<PackCheckState, String> {
  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value));

  let (name, remote) = resolve_remote_meta(&app, server.as_deref()).await?;
  let target = resources_dir(server.as_deref()).join(&name);

  let installed = read_meta(&meta_path(server.as_deref(), &name))
    .filter(|meta| verify_sha256(&target, &meta.sha256));

  match installed {
    Some(meta) if meta.sha256 == remote.sha256 => Ok(PackCheckState::Current { meta }),
    Some(meta) => Ok(PackCheckState::Outdated {
      remote,
      current_version: Some(meta.version),
      current_installed_at: meta.installed_at,
    }),
    None => Ok(PackCheckState::Outdated {
      remote,
      current_version: None,
      current_installed_at: None,
    }),
  }
}

/// Swaps a verified staging file into place, keeping the old pack until then.
fn replace_file(staging: &Path, target: &Path) -> Result<(), String> {
  if !staging.is_file() {
    return Err(crate::tr!("Загруженный ресурс-пак не найден", "Downloaded resource pack is missing").to_string());
  }

  let backup = target.with_extension("bak");
  let had_target = target.is_file();

  if had_target {
    let _ = fs::remove_file(&backup);
    fs::rename(target, &backup).map_err(|e| e.to_string())?;
  }

  match fs::rename(staging, target) {
    Ok(()) => {
      let _ = fs::remove_file(&backup);
      Ok(())
    }
    Err(error) => {
      if had_target {
        let _ = fs::rename(&backup, target);
      }
      let _ = fs::remove_file(staging);
      Err(error.to_string())
    }
  }
}

#[tauri::command]
pub async fn pack_update(app: AppHandle, server: Option<String>) -> Result<PackMeta, String> {
  // Pack update has its own cancel flag and must not inherit an earlier stop.
  crate::common::Job::Pack.reset();

  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value));

  // Replacing a pack under a running client is unsafe on Windows.
  if crate::commands::running_pid().is_some() {
    return Err(crate::tr!("Закройте игру, чтобы обновить ресурс-пак", "Close the game to update the resource pack").into());
  }

  let (name, remote) = resolve_remote_meta(&app, server.as_deref()).await?;
  let dir = resources_dir(server.as_deref());
  let target = dir.join(&name);
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

  // Download beside the target and swap only after the hash matches.
  let staging = target.with_extension("download");
  let _ = fs::remove_file(&staging);
  let mut downloaded = false;

  for attempt in 1..=crate::retry::ATTEMPTS {
    let progress = Progress::new(&app, crate::common::Sink::Event("pack-progress"), crate::tr!("Загрузка ресурс-пака…", "Downloading the resource pack…"), 0.0, 100.0);

    match download_file(&remote.url, &staging, crate::common::Job::Pack, Some(&progress)).await {
      Ok(()) => {
        if crate::common::verify_sha256_async(staging.clone(), remote.sha256.clone()).await {
          replace_file(&staging, &target)?;
          downloaded = true;
          break;
        }

        let _ = fs::remove_file(&staging);
      }
      Err(error) => {
        if attempt == crate::retry::ATTEMPTS {
          let _ = fs::remove_file(&staging);
          return Err(error);
        }
      }
    }

    if attempt < crate::retry::ATTEMPTS {
      crate::retry::emit_message(&app, format!("{}: {attempt}/{}", crate::tr!("Пак: повтор загрузки", "Pack: retry"), crate::retry::ATTEMPTS));
      tokio::time::sleep(std::time::Duration::from_millis(400 * 2u64.pow(attempt - 1))).await;
    }
  }

  if !downloaded {
    return Err(crate::tr!(
      "Хэш загруженного ресурс-пака не совпал, попробуйте ещё раз",
      "Downloaded resource pack hash mismatch, please try again",
    )
    .into());
  }

  let mut meta = remote.clone();
  meta.installed_at = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .ok()
    .map(|elapsed| elapsed.as_secs());

  let meta_path = meta_path(server.as_deref(), &name);
  if let Some(parent) = meta_path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  fs::write(
    meta_path,
    serde_json::to_string(&meta).map_err(|e| e.to_string())?,
  )
  .map_err(|e| e.to_string())?;

  ensure_pack_enabled(server.as_deref())?;

  Ok(remote)
}

#[cfg(test)]
mod tests {
  use super::{pack_name, replace_file, resource_packs_line};
  use std::fs;
  use std::time::{SystemTime, UNIX_EPOCH};

  fn test_dir() -> std::path::PathBuf {
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
    let dir = std::env::temp_dir().join(format!("janus-pack-test-{}-{stamp}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    dir
  }

  #[test]
  fn a_failed_replacement_keeps_the_old_pack() {
    let dir = test_dir();
    let target = dir.join("server.zip");
    fs::write(&target, b"old").unwrap();

    assert!(replace_file(&dir.join("missing.download"), &target).is_err());
    assert_eq!(fs::read(&target).unwrap(), b"old");

    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn a_verified_replacement_swaps_the_pack_and_cleans_the_backup() {
    let dir = test_dir();
    let target = dir.join("server.zip");
    let staging = dir.join("server.download");
    fs::write(&target, b"old").unwrap();
    fs::write(&staging, b"new").unwrap();

    replace_file(&staging, &target).unwrap();

    assert_eq!(fs::read(&target).unwrap(), b"new");
    assert!(!staging.exists());
    assert!(!target.with_extension("bak").exists());

    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn server_packs_are_named_after_the_server() {
    assert_eq!(pack_name(None), "generated.zip");
    assert_eq!(pack_name(Some("")), "generated.zip");
    assert_eq!(pack_name(Some("bisquite")), "bisquite.zip");
  }

  #[test]
  fn resource_packs_line_uses_json_array_form() {
    let entries = vec!["fabric".to_string(), "file/bisquite.zip".to_string()];
    assert_eq!(resource_packs_line(&entries), r#"resourcePacks:["fabric","file/bisquite.zip"]"#);
  }
}
