//! Disk usage and cleanup of unused runtimes, mods, packs and JREs.

use super::catalog::{
  fetch_catalog, fetch_content_manifest, read_content_state, ContentManifest, ContentState, ServerInstall,
};
use crate::common::{
  get_game_dir, layout_server, safe_content_path, server_game_dir, servers_dir, shared_assets_dir,
  shared_content_dir, shared_java_dir, shared_libraries_dir, shared_runtimes_dir,
};
use serde::Serialize;
use std::fs;
use std::path::Path;
use tauri::AppHandle;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentOverview {
  bundles: std::collections::HashMap<String, String>,
  servers: std::collections::HashMap<String, std::collections::HashMap<String, String>>,
}

fn bundle_states(manifest: &ContentManifest, state: &ContentState) -> std::collections::HashMap<String, String> {
  manifest
    .bundles
    .iter()
    .map(|(name, info)| {
      let status = match state.bundles.get(name) {
        Some(version) if version == &info.version => "ready",
        Some(_) => "outdated",
        None => "missing",
      };

      (name.clone(), status.to_string())
    })
    .collect()
}

#[tauri::command]
pub async fn content_overview(
  app: AppHandle,
  server: Option<String>,
  servers: Option<Vec<String>>,
) -> Result<ContentOverview, String> {
  let game_dir = get_game_dir();
  let manifest = fetch_content_manifest(&app, None).await?;
  let server = server
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value));

  let mut server_ids: Vec<String> = servers
    .unwrap_or_default()
    .into_iter()
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| crate::commands::valid_server_id(value))
    .collect();

  if let Some(id) = server.as_ref() {
    server_ids.push(id.clone());
  }

  server_ids.sort();
  server_ids.dedup();

  let mut per_server = std::collections::HashMap::new();
  for id in server_ids {
    let state = read_content_state(&game_dir, &id);
    per_server.insert(id, bundle_states(&manifest, &state));
  }

  let selected_state = read_content_state(&game_dir, layout_server(server.as_deref()));
  let bundles = server
    .as_ref()
    .and_then(|id| per_server.get(id).cloned())
    .unwrap_or_else(|| bundle_states(&manifest, &selected_state));

  Ok(ContentOverview { bundles, servers: per_server })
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

  let runtimes = directory_size(&shared_runtimes_dir(&game_dir));
  let assets = directory_size(&shared_assets_dir(&game_dir));
  let libraries = directory_size(&shared_libraries_dir(&game_dir));
  let java = directory_size(&shared_java_dir(&game_dir));

  let mut mods = directory_size(&shared_content_dir(&game_dir));
  let mut packs = 0u64;

  for entry in fs::read_dir(servers_dir(&game_dir)).into_iter().flatten().flatten() {
    let game = entry.path().join("game");
    if !game.is_dir() {
      continue;
    }

    mods += directory_size(&game.join("mods")) + directory_size(&game.join("content/mods"));
    packs += directory_size(&game.join("resourcepacks"));
  }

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

/// Recently played servers keep their runtime briefly after leaving the catalog.
const RECENT_SERVER_KEEP: usize = 3;
const RECENT_SERVER_WINDOW_SECS: u64 = 30 * 24 * 60 * 60;

fn recent_installs(game_dir: &Path) -> Vec<(String, ServerInstall)> {
  let now = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|elapsed| elapsed.as_secs())
    .unwrap_or(0);

  let mut recent: Vec<(String, ServerInstall)> = Vec::new();

  for entry in fs::read_dir(servers_dir(game_dir)).into_iter().flatten().flatten() {
    let path = entry.path();
    if !path.is_dir() {
      continue;
    }

    let Some(name) = path.file_name().map(|value| value.to_string_lossy().to_string()) else {
      continue;
    };
    let raw = match fs::read_to_string(path.join("state").join("server.json")) {
      Ok(raw) => raw,
      Err(_) => continue,
    };
    let Ok(install) = serde_json::from_str::<ServerInstall>(&raw) else {
      continue;
    };

    if install
      .last_used
      .is_some_and(|used| now.saturating_sub(used) <= RECENT_SERVER_WINDOW_SECS)
    {
      recent.push((name, install));
    }
  }

  recent.sort_by_key(|(_, install)| std::cmp::Reverse(install.last_used.unwrap_or(0)));
  recent.truncate(RECENT_SERVER_KEEP);
  recent
}

/// Removes unused content; `keep` doubles as protected selected servers.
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

  for entry in fs::read_dir(shared_runtimes_dir(&game_dir)).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    if entry.path().is_dir() && !keep_runtimes.contains(&name) {
      remove_dir(&entry.path(), format!("shared/runtimes/{name}"), &mut removed, &mut freed);
    }
  }

  for entry in fs::read_dir(shared_java_dir(&game_dir)).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    let Some(major) = name.strip_prefix("jre").and_then(|value| value.parse::<u32>().ok()) else { continue };

    if !keep_java.contains(&major) {
      remove_dir(&entry.path(), format!("shared/java/{name}"), &mut removed, &mut freed);
    }
  }

  // Drop managed content of servers no longer in the catalog without touching
  // their worlds, configs or options.
  for entry in fs::read_dir(servers_dir(&game_dir)).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    if keep_servers.contains(&name) {
      continue;
    }

    let state = read_content_state(&game_dir, &name);
    let server_game = server_game_dir(&game_dir, &name);

    for path in state.files.keys() {
      if !safe_content_path(path) {
        continue;
      }

      let local = server_game.join(path);
      if !local.is_file() {
        continue;
      }

      let size = local.metadata().map(|meta| meta.len()).unwrap_or(0);
      if fs::remove_file(&local).is_ok() {
        freed += size;
        removed.push(format!("servers/{name}/{path}"));
      }
    }
  }

  crate::diag::info(format!(
    "cleanup: freed {freed} bytes, removed {} entries",
    removed.len()
  ));

  Ok(CleanupReport { freed, removed })
}
