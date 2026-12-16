use std::fs;
use std::path::{Path, PathBuf};

use super::get_game_dir;

pub const SHARED_DIR: &str = "shared";
pub const SERVERS_DIR: &str = "servers";
pub const STATE_DIR: &str = "state";

pub fn shared_dir(game_dir: &Path) -> PathBuf {
  game_dir.join(SHARED_DIR)
}

pub fn shared_assets_dir(game_dir: &Path) -> PathBuf {
  shared_dir(game_dir).join("assets")
}

pub fn shared_libraries_dir(game_dir: &Path) -> PathBuf {
  shared_dir(game_dir).join("libraries")
}

pub fn shared_runtimes_dir(game_dir: &Path) -> PathBuf {
  shared_dir(game_dir).join("runtimes")
}

pub fn shared_java_dir(game_dir: &Path) -> PathBuf {
  shared_dir(game_dir).join("java")
}

pub fn shared_content_dir(game_dir: &Path) -> PathBuf {
  shared_dir(game_dir).join("content")
}

pub fn state_dir(game_dir: &Path) -> PathBuf {
  game_dir.join(STATE_DIR)
}

pub fn servers_dir(game_dir: &Path) -> PathBuf {
  game_dir.join(SERVERS_DIR)
}

pub fn server_game_dir(game_dir: &Path, server: &str) -> PathBuf {
  servers_dir(game_dir).join(server).join("game")
}

pub fn server_state_dir(game_dir: &Path, server: &str) -> PathBuf {
  servers_dir(game_dir).join(server).join("state")
}

/// Folder name used when a command has no explicit server selected.
pub fn layout_server(server: Option<&str>) -> &str {
  server.filter(|value| !value.is_empty()).unwrap_or("default")
}

pub fn valid_server_id(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 32
    && value
      .chars()
      .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
}

/// Moves the old flat layout into `shared/` and per-server folders once.
pub fn migrate_legacy_layout() {
  let root = get_game_dir();
  if let Err(error) = migrate_legacy_layout_at(&root) {
    crate::diag::warn(format!("layout: migration failed: {error}"));
  }
}

fn old_servers_state(root: &Path) -> Vec<(String, serde_json::Value)> {
  let raw = match fs::read_to_string(root.join("logs").join("servers.state.json")) {
    Ok(raw) => raw,
    Err(_) => return Vec::new(),
  };
  let value: serde_json::Value = match serde_json::from_str(&raw) {
    Ok(value) => value,
    Err(_) => return Vec::new(),
  };
  let Some(servers) = value.get("servers").and_then(|value| value.as_object()) else {
    return Vec::new();
  };

  servers
    .iter()
    .filter(|(id, _)| valid_server_id(id))
    .map(|(id, value)| (id.clone(), value.clone()))
    .collect()
}

fn old_catalog_ids(root: &Path) -> (Option<String>, Vec<String>) {
  let raw = match fs::read_to_string(root.join("logs").join("catalog.cache.json")) {
    Ok(raw) => raw,
    Err(_) => return (None, Vec::new()),
  };
  let value: serde_json::Value = match serde_json::from_str(&raw) {
    Ok(value) => value,
    Err(_) => return (None, Vec::new()),
  };
  let default = value
    .get("default")
    .and_then(|value| value.as_str())
    .filter(|id| valid_server_id(id))
    .map(str::to_string);
  let ids = value
    .get("servers")
    .and_then(|value| value.as_object())
    .map(|servers| {
      servers
        .keys()
        .filter(|id| valid_server_id(id))
        .cloned()
        .collect::<Vec<_>>()
    })
    .unwrap_or_default();

  (default, ids)
}

fn known_server_ids(
  root: &Path,
  source: &Path,
  old_servers: &[(String, serde_json::Value)],
) -> std::collections::HashSet<String> {
  let mut ids: std::collections::HashSet<String> = old_servers
    .iter()
    .map(|(id, _)| id.clone())
    .collect();

  let (_, catalog_ids) = old_catalog_ids(root);
  ids.extend(catalog_ids);

  for entry in fs::read_dir(source.join("mods")).into_iter().flatten().flatten() {
    if entry.path().is_dir() {
      let name = entry.file_name().to_string_lossy().to_string();
      if valid_server_id(&name) {
        ids.insert(name);
      }
    }
  }

  ids
}

fn pick_target_server(
  root: &Path,
  known: &std::collections::HashSet<String>,
  old_servers: &[(String, serde_json::Value)],
) -> String {
  let mut latest: Option<(u64, String)> = None;

  for (id, value) in old_servers {
    if let Some(used) = value.get("lastUsed").and_then(|value| value.as_u64()) {
      if latest.as_ref().is_none_or(|(best, _)| used > *best) {
        latest = Some((used, id.clone()));
      }
    }
  }

  if let Some((_, id)) = latest {
    if valid_server_id(&id) {
      return id;
    }
  }

  let (default, catalog_ids) = old_catalog_ids(root);
  if let Some(id) = default {
    return id;
  }
  if known.contains("lobby") {
    return "lobby".to_string();
  }
  if catalog_ids.len() == 1 {
    return catalog_ids[0].clone();
  }

  "legacy".to_string()
}

fn move_path(src: &Path, dst: &Path) -> Result<(), String> {
  if !src.exists() || src == dst {
    return Ok(());
  }

  if let Some(parent) = dst.parent() {
    fs::create_dir_all(parent).map_err(|e| format!("{}: {e}", parent.display()))?;
  }

  if !dst.exists() {
    return fs::rename(src, dst).map_err(|e| format!("{} -> {}: {e}", src.display(), dst.display()));
  }

  if src.is_dir() && dst.is_dir() {
    for entry in fs::read_dir(src).map_err(|e| format!("{}: {e}", src.display()))? {
      let entry = entry.map_err(|e| e.to_string())?;
      move_path(&entry.path(), &dst.join(entry.file_name()))?;
    }
    let _ = fs::remove_dir(src);
    return Ok(());
  }

  // Destination already has a file of the same name: leave the old copy in
  // place instead of overwriting user data.
  eprintln!("layout: leaving {} (destination exists: {})", src.display(), dst.display());
  Ok(())
}

fn remove_empty_tree(path: &Path) {
  if !path.is_dir() {
    return;
  }

  if let Ok(entries) = fs::read_dir(path) {
    for entry in entries.flatten() {
      remove_empty_tree(&entry.path());
    }
  }

  let _ = fs::remove_dir(path);
}

fn distribute_mutable(
  root: &Path,
  source: &Path,
  target: &str,
  known: &std::collections::HashSet<String>,
) -> Result<(), String> {
  let target_game = server_game_dir(root, target);

  let source_mods = source.join("mods");
  if source_mods.is_dir() {
    for entry in fs::read_dir(&source_mods).map_err(|e| e.to_string())?.flatten() {
      let name = entry.file_name().to_string_lossy().to_string();
      let destination = if entry.path().is_dir() && valid_server_id(&name) {
        server_game_dir(root, &name).join("mods").join(&name)
      } else {
        target_game.join("mods").join(&name)
      };
      move_path(&entry.path(), &destination)?;
    }
    remove_empty_tree(&source_mods);
  }

  let source_content = source.join("content");
  if source_content.is_dir() {
    let mut files = Vec::new();
    for entry in walkdir::WalkDir::new(&source_content).into_iter().filter_map(Result::ok) {
      if entry.file_type().is_file() {
        files.push(entry.into_path());
      }
    }

    for path in files {
      let relative = path.strip_prefix(source).map_err(|e| e.to_string())?.to_path_buf();
      let parts: Vec<&str> = relative
        .iter()
        .map(|part| part.to_str().unwrap_or_default())
        .collect();
      let owner = if parts.len() >= 4
        && parts[0] == "content"
        && parts[1] == "mods"
        && valid_server_id(parts[3])
        && known.contains(parts[3])
      {
        parts[3]
      } else {
        target
      };

      move_path(&path, &server_game_dir(root, owner).join(&relative))?;
    }

    remove_empty_tree(&source_content);
  }

  let source_packs = source.join("resourcepacks");
  if source_packs.is_dir() {
    for entry in fs::read_dir(&source_packs).map_err(|e| e.to_string())?.flatten() {
      let name = entry.file_name().to_string_lossy().to_string();
      let destination = if name == "pack.meta.json" {
        server_state_dir(root, target).join(&name)
      } else if let Some(stem) = name
        .strip_prefix("pack.meta.")
        .and_then(|value| value.strip_suffix(".json"))
      {
        let owner = if valid_server_id(stem) && known.contains(stem) { stem } else { target };
        server_state_dir(root, owner).join(&name)
      } else if let Some(stem) = name.strip_suffix(".zip") {
        let owner = if valid_server_id(stem) && known.contains(stem) { stem } else { target };
        server_game_dir(root, owner).join("resourcepacks").join(&name)
      } else {
        target_game.join("resourcepacks").join(&name)
      };
      move_path(&entry.path(), &destination)?;
    }
    remove_empty_tree(&source_packs);
  }

  for name in [
    "options.txt",
    "config",
    "saves",
    "screenshots",
    "server-resource-packs",
    "stats",
    "crash-reports",
  ] {
    let src = source.join(name);
    if src.exists() {
      move_path(&src, &target_game.join(name))?;
    }
  }

  Ok(())
}

fn migrate_old_state_files(
  root: &Path,
  target: &str,
  old_servers: &[(String, serde_json::Value)],
) -> Result<(), String> {
  for (id, value) in old_servers {
    let path = server_state_dir(root, id).join("server.json");
    if path.exists() {
      continue;
    }
    if let Some(parent) = path.parent() {
      fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(
      &path,
      serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
  }

  let old_logs = root.join("logs");
  let state = state_dir(root);
  fs::create_dir_all(&state).map_err(|e| e.to_string())?;

  for name in ["manifest.cache.json", "catalog.cache.json", "versions.cache.json"] {
    let src = old_logs.join(name);
    if src.exists() {
      move_path(&src, &state.join(name))?;
    }
  }

  let old_content_state = old_logs.join("content.state.json");
  if old_content_state.exists() {
    let destination = server_state_dir(root, target).join("content.state.json");
    if !destination.exists() {
      move_path(&old_content_state, &destination)?;
    }
  }

  let old_servers_state = old_logs.join("servers.state.json");
  if old_servers_state.exists() {
    let _ = fs::remove_file(old_servers_state);
  }

  Ok(())
}

fn migrate_legacy_layout_at(root: &Path) -> Result<(), String> {
  let marker = state_dir(root).join("layout.json");
  let previous_marker = marker.is_file();

  if let Ok(raw) = fs::read_to_string(&marker) {
    if let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) {
      if value.get("version").and_then(|value| value.as_u64()) == Some(2) {
        return Ok(());
      }
    }
  }

  let old_servers = old_servers_state(root);
  let source = if previous_marker {
    server_game_dir(root, "legacy")
  } else {
    root.to_path_buf()
  };
  let known = known_server_ids(root, &source, &old_servers);
  let target = pick_target_server(root, &known, &old_servers);

  let shared = shared_dir(root);
  for name in ["runtimes", "assets", "libraries", "java"] {
    let src = root.join(name);
    if src.exists() {
      move_path(&src, &shared.join(name))?;
    }
  }

  distribute_mutable(root, &source, &target, &known)?;
  migrate_old_state_files(root, &target, &old_servers)?;

  if previous_marker && target != "legacy" {
    remove_empty_tree(&source);
    let _ = fs::remove_dir(servers_dir(root).join("legacy"));
  }

  if let Some(parent) = marker.parent() {
    fs::create_dir_all(parent).map_err(|e| format!("{}: {e}", parent.display()))?;
  }

  fs::write(&marker, "{\"layout\":\"shared-servers\",\"version\":2}\n")
    .map_err(|e| format!("{}: {e}", marker.display()))
}

#[cfg(test)]
mod tests {
  use super::*;

  fn temp_root(name: &str) -> PathBuf {
    let stamp = std::time::SystemTime::now()
      .duration_since(std::time::UNIX_EPOCH)
      .unwrap()
      .as_nanos();
    let root = std::env::temp_dir().join(format!("janus-layout-{name}-{}-{stamp}", std::process::id()));
    fs::create_dir_all(&root).unwrap();
    root
  }

  #[test]
  fn shared_and_server_paths_are_separated() {
    let root = Path::new("/games");
    assert_eq!(shared_assets_dir(root), Path::new("/games/shared/assets"));
    assert_eq!(shared_libraries_dir(root), Path::new("/games/shared/libraries"));
    assert_eq!(shared_runtimes_dir(root), Path::new("/games/shared/runtimes"));
    assert_eq!(shared_java_dir(root), Path::new("/games/shared/java"));
    assert_eq!(shared_content_dir(root), Path::new("/games/shared/content"));
    assert_eq!(server_game_dir(root, "lobby"), Path::new("/games/servers/lobby/game"));
    assert_eq!(server_state_dir(root, "lobby"), Path::new("/games/servers/lobby/state"));
  }

  #[test]
  fn legacy_layout_is_migrated_into_the_last_server() {
    let root = temp_root("migrate");
    fs::create_dir_all(root.join("runtimes/1.20.1-fabric-java17")).unwrap();
    fs::create_dir_all(root.join("assets/objects")).unwrap();
    fs::create_dir_all(root.join("saves/world")).unwrap();
    fs::create_dir_all(root.join("config")).unwrap();
    fs::create_dir_all(root.join("mods/1.20.1/bisquite")).unwrap();
    fs::write(root.join("mods/1.20.1/bisquite/hud.jar"), "hud").unwrap();
    fs::create_dir_all(root.join("mods/biomebay-client.jar")).unwrap();
    fs::create_dir_all(root.join("content/mods/1.20.1/bisquite")).unwrap();
    fs::write(root.join("content/mods/1.20.1/bisquite/hud.jar"), "hud").unwrap();
    fs::create_dir_all(root.join("resourcepacks")).unwrap();
    fs::write(root.join("resourcepacks/bisquite.zip"), "pack").unwrap();
    fs::write(root.join("resourcepacks/pack.meta.bisquite.json"), "{}").unwrap();
    fs::write(root.join("options.txt"), "renderDistance:8\n").unwrap();
    fs::create_dir_all(root.join("logs")).unwrap();
    fs::write(root.join("logs/launcher.log"), "log").unwrap();
    fs::write(
      root.join("logs/servers.state.json"),
      r#"{"servers":{"lobby":{"lastUsed":10},"bisquite":{"lastUsed":20}}}"#,
    )
    .unwrap();
    fs::write(root.join("logs/content.state.json"), r#"{"bundles":{},"files":{}}"#).unwrap();

    migrate_legacy_layout_at(&root).unwrap();

    assert!(root.join("shared/runtimes/1.20.1-fabric-java17").is_dir());
    assert!(root.join("shared/assets/objects").is_dir());
    assert!(root.join("servers/bisquite/game/saves/world").is_dir());
    assert!(root.join("servers/bisquite/game/config").is_dir());
    assert!(root.join("servers/bisquite/game/options.txt").is_file());
    assert!(root.join("servers/bisquite/game/mods/1.20.1/bisquite/hud.jar").is_file());
    assert!(root.join("servers/bisquite/game/content/mods/1.20.1/bisquite/hud.jar").is_file());
    assert!(root.join("servers/bisquite/game/resourcepacks/bisquite.zip").is_file());
    assert!(root.join("servers/bisquite/state/pack.meta.bisquite.json").is_file());
    assert!(root.join("servers/bisquite/state/content.state.json").is_file());
    assert!(root.join("servers/bisquite/state/server.json").is_file());
    assert!(root.join("logs/launcher.log").is_file());
    assert!(!root.join("runtimes").exists());
    assert!(!root.join("options.txt").exists());
    assert!(!root.join("logs/servers.state.json").exists());
    let marker = fs::read_to_string(root.join("state/layout.json")).unwrap();
    assert!(marker.contains("\"version\":2"));

    // A new legacy-looking directory is left alone after the marker exists.
    fs::create_dir_all(root.join("runtimes/new")).unwrap();
    migrate_legacy_layout_at(&root).unwrap();
    assert!(root.join("runtimes/new").is_dir());

    let _ = fs::remove_dir_all(&root);
  }
}
