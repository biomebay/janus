//! Disk usage and cleanup of unused runtimes, mods, packs and JREs.

use super::catalog::{
  fetch_catalog, fetch_content_manifest, read_content_state, servers_state_path, ServerInstall,
  ServersState,
};
use crate::common::get_game_dir;
use serde::Serialize;
use std::fs;
use std::path::Path;
use tauri::AppHandle;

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
