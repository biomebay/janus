//! Per-server game options, save metadata and save backups.

use crate::common::{get_game_dir, no_console, safe_content_path, server_game_dir, server_state_dir};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProfileOptions {
  pub render_distance: u32,
  pub simulation_distance: u32,
  pub max_fps: u32,
  pub graphics_mode: String,
  pub particles: String,
  pub render_clouds: bool,
  pub enable_vsync: bool,
  pub gui_scale: u32,
  #[serde(default)]
  pub fps_diagnostics: bool,
}

impl Default for ProfileOptions {
  fn default() -> Self {
    Self {
      render_distance: 12,
      simulation_distance: 12,
      max_fps: 120,
      graphics_mode: "fancy".to_string(),
      particles: "all".to_string(),
      render_clouds: true,
      enable_vsync: true,
      gui_scale: 0,
      fps_diagnostics: false,
    }
  }
}

impl ProfileOptions {
  fn validate(mut self) -> Result<Self, String> {
    if !(2..=32).contains(&self.render_distance) {
      return Err(crate::tr!("Дальность прорисовки: от 2 до 32", "Render distance must be between 2 and 32").to_string());
    }
    if !(5..=32).contains(&self.simulation_distance) {
      return Err(crate::tr!("Дальность симуляции: от 5 до 32", "Simulation distance must be between 5 and 32").to_string());
    }
    if !(10..=260).contains(&self.max_fps) {
      return Err(crate::tr!("Лимит FPS: от 10 до 260", "Max FPS must be between 10 and 260").to_string());
    }
    if !(0..=4).contains(&self.gui_scale) {
      return Err(crate::tr!("Масштаб интерфейса: от 0 до 4", "GUI scale must be between 0 and 4").to_string());
    }

    self.graphics_mode = self.graphics_mode.trim().to_ascii_lowercase();
    if !matches!(self.graphics_mode.as_str(), "fast" | "fancy" | "fabulous") {
      return Err(crate::tr!("Неизвестный режим графики", "Unknown graphics mode").to_string());
    }

    self.particles = self.particles.trim().to_ascii_lowercase();
    if !matches!(self.particles.as_str(), "all" | "decreased" | "minimal") {
      return Err(crate::tr!("Неизвестный режим частиц", "Unknown particles mode").to_string());
    }

    Ok(self)
  }

  fn managed_lines(&self) -> [(&'static str, String); 8] {
    let graphics = match self.graphics_mode.as_str() {
      "fast" => "0",
      "fabulous" => "2",
      _ => "1",
    };
    let particles = match self.particles.as_str() {
      "decreased" => "1",
      "minimal" => "2",
      _ => "0",
    };

    [
      ("renderDistance", self.render_distance.to_string()),
      ("simulationDistance", self.simulation_distance.to_string()),
      ("maxFps", self.max_fps.to_string()),
      ("graphicsMode", graphics.to_string()),
      ("particles", particles.to_string()),
      ("renderClouds", format!("\"{}\"", self.render_clouds)),
      ("enableVsync", self.enable_vsync.to_string()),
      ("guiScale", self.gui_scale.to_string()),
    ]
  }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveInfo {
  name: String,
  size: u64,
  modified_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveBackup {
  name: String,
  created_at: u64,
  size: u64,
  saves: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerProfile {
  server: String,
  options: ProfileOptions,
  options_exists: bool,
  saves: Vec<SaveInfo>,
  backups: Vec<SaveBackup>,
}

fn now_secs() -> u64 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map(|elapsed| elapsed.as_secs())
    .unwrap_or(0)
}

fn now_millis() -> u128 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map(|elapsed| elapsed.as_millis())
    .unwrap_or(0)
}

fn normalize_server(server: Option<String>) -> Result<String, String> {
  let value = server.unwrap_or_default().trim().to_ascii_lowercase();
  if !super::valid_server_id(&value) {
    return Err(crate::tr!("Некорректный сервер", "Invalid server").to_string());
  }
  Ok(value)
}

fn game_dir_for(server: &str) -> PathBuf {
  server_game_dir(&get_game_dir(), server)
}

fn state_dir_for(server: &str) -> PathBuf {
  server_state_dir(&get_game_dir(), server)
}

fn options_path(game_dir: &Path) -> PathBuf {
  game_dir.join("options.txt")
}

fn option_value<'a>(lines: &'a [String], key: &str) -> Option<&'a str> {
  let prefix = format!("{key}:");
  lines
    .iter()
    .rev()
    .find_map(|line| line.strip_prefix(&prefix))
}

fn parse_options(lines: &[String]) -> ProfileOptions {
  let defaults = ProfileOptions::default();

  let parse_u32 = |key: &str, fallback: u32| {
    option_value(lines, key)
      .and_then(|value| value.trim().parse::<u32>().ok())
      .unwrap_or(fallback)
  };

  let graphics_mode = match option_value(lines, "graphicsMode").and_then(|value| value.trim().parse::<u32>().ok()) {
    Some(0) => "fast".to_string(),
    Some(2) => "fabulous".to_string(),
    _ => "fancy".to_string(),
  };

  let particles = match option_value(lines, "particles").and_then(|value| value.trim().parse::<u32>().ok()) {
    Some(1) => "decreased".to_string(),
    Some(2) => "minimal".to_string(),
    _ => "all".to_string(),
  };

  let parse_quoted_bool = |key: &str| {
    option_value(lines, key)
      .map(|value| value.trim().trim_matches('"'))
      .and_then(|value| match value {
        "true" => Some(true),
        "false" => Some(false),
        _ => None,
      })
  };

  ProfileOptions {
    render_distance: parse_u32("renderDistance", defaults.render_distance).clamp(2, 32),
    simulation_distance: parse_u32("simulationDistance", defaults.simulation_distance).clamp(5, 32),
    max_fps: parse_u32("maxFps", defaults.max_fps).clamp(10, 260),
    graphics_mode,
    particles,
    render_clouds: parse_quoted_bool("renderClouds").unwrap_or(defaults.render_clouds),
    enable_vsync: parse_quoted_bool("enableVsync").unwrap_or(defaults.enable_vsync),
    gui_scale: parse_u32("guiScale", defaults.gui_scale).clamp(0, 4),
    fps_diagnostics: false,
  }
}

fn read_options(path: &Path) -> ProfileOptions {
  fs::read_to_string(path)
    .map(|raw| parse_options(&raw.lines().map(str::to_string).collect::<Vec<_>>()))
    .unwrap_or_default()
}

fn write_options(path: &Path, options: &ProfileOptions) -> Result<(), String> {
  let existing = fs::read_to_string(path).unwrap_or_default();
  let mut lines: Vec<String> = existing.lines().map(str::to_string).collect();
  let managed: HashMap<&str, String> = options.managed_lines().into_iter().collect();
  let mut seen: HashSet<String> = HashSet::new();
  let mut result: Vec<String> = Vec::with_capacity(lines.len() + 8);

  for line in lines.drain(..) {
    let key = line.split_once(':').map(|(key, _)| key.to_string());
    if let Some(key) = key {
      if let Some(value) = managed.get(key.as_str()) {
        if seen.insert(key.clone()) {
          result.push(format!("{key}:{value}"));
        }
        continue;
      }
    }
    result.push(line);
  }

  for (key, value) in options.managed_lines() {
    if seen.insert(key.to_string()) {
      result.push(format!("{key}:{value}"));
    }
  }

  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  fs::write(path, format!("{}\n", result.join("\n"))).map_err(|e| e.to_string())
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

fn modified_secs(path: &Path) -> u64 {
  fs::metadata(path)
    .ok()
    .and_then(|meta| meta.modified().ok())
    .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
    .map(|elapsed| elapsed.as_secs())
    .unwrap_or(0)
}

fn list_saves(game_dir: &Path) -> Vec<SaveInfo> {
  let saves_dir = game_dir.join("saves");
  let mut saves: Vec<SaveInfo> = fs::read_dir(&saves_dir)
    .into_iter()
    .flatten()
    .flatten()
    .filter(|entry| entry.path().is_dir())
    .map(|entry| {
      let path = entry.path();
      SaveInfo {
        name: entry.file_name().to_string_lossy().to_string(),
        size: directory_size(&path),
        modified_at: modified_secs(&path),
      }
    })
    .collect();
  saves.sort_by(|a, b| b.modified_at.cmp(&a.modified_at).then_with(|| a.name.cmp(&b.name)));
  saves
}

fn backups_dir(state_dir: &Path) -> PathBuf {
  state_dir.join("backups")
}

fn backup_info(path: &Path) -> Option<SaveBackup> {
  let name = path.file_name()?.to_string_lossy().to_string();
  if !name.starts_with("saves-") || !name.ends_with(".zip") {
    return None;
  }

  let metadata = fs::metadata(path).ok()?;
  let file = fs::File::open(path).ok()?;
  let mut archive = zip::ZipArchive::new(file).ok()?;
  let mut saves = HashSet::new();

  for index in 0..archive.len() {
    let entry = archive.by_index(index).ok()?;
    let raw = entry.name().to_string();
    if let Some(rest) = raw.strip_prefix("saves/") {
      if let Some(world) = rest.split('/').next().filter(|world| !world.is_empty()) {
        saves.insert(world.to_string());
      }
    }
  }

  Some(SaveBackup {
    name,
    created_at: metadata
      .modified()
      .ok()
      .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
      .map(|elapsed| elapsed.as_secs())
      .unwrap_or(0),
    size: metadata.len(),
    saves: saves.len(),
  })
}

fn list_backups(state_dir: &Path) -> Vec<SaveBackup> {
  let dir = backups_dir(state_dir);
  let mut backups: Vec<SaveBackup> = fs::read_dir(&dir)
    .into_iter()
    .flatten()
    .flatten()
    .filter_map(|entry| backup_info(&entry.path()))
    .collect();
  backups.sort_by(|a, b| b.created_at.cmp(&a.created_at).then_with(|| a.name.cmp(&b.name)));
  backups
}

fn has_saves(saves_dir: &Path) -> bool {
  fs::read_dir(saves_dir)
    .map(|mut entries| entries.next().is_some())
    .unwrap_or(false)
}

fn create_backup_at(
  game_dir: &Path,
  state_dir: &Path,
  prefix: &str,
) -> Result<SaveBackup, String> {
  let saves_dir = game_dir.join("saves");
  if !has_saves(&saves_dir) {
    return Err(crate::tr!("Нет сохранений для резервной копии", "There are no saves to back up").to_string());
  }

  let dir = backups_dir(state_dir);
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

  let mut name = format!("{prefix}-{}.zip", now_secs());
  if dir.join(&name).exists() {
    name = format!("{prefix}-{}.zip", now_millis());
  }
  let target = dir.join(&name);
  let temp = dir.join(format!("{name}.part"));
  let result = (|| -> Result<(), String> {
    let file = fs::File::create(&temp).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(file);
    let options = zip::write::SimpleFileOptions::default()
      .compression_method(zip::CompressionMethod::Deflated);

    for entry in walkdir::WalkDir::new(&saves_dir).into_iter().filter_map(Result::ok) {
      if !entry.file_type().is_file() {
        continue;
      }
      let relative = entry
        .path()
        .strip_prefix(&saves_dir)
        .map_err(|e| e.to_string())?
        .to_string_lossy()
        .replace('\\', "/");
      if !safe_content_path(&relative) {
        continue;
      }
      let archive_name = format!("saves/{relative}");
      zip
        .start_file(archive_name, options)
        .map_err(|e| e.to_string())?;
      let mut source = fs::File::open(entry.path()).map_err(|e| e.to_string())?;
      io::copy(&mut source, &mut zip).map_err(|e| e.to_string())?;
    }

    zip.finish().map_err(|e| e.to_string())?;
    if target.exists() {
      let _ = fs::remove_file(&target);
    }
    fs::rename(&temp, &target).map_err(|e| e.to_string())
  })();

  if let Err(error) = result {
    let _ = fs::remove_file(&temp);
    return Err(error);
  }

  backup_info(&target).ok_or_else(|| {
    crate::tr!("Не удалось прочитать резервную копию", "Could not read the save backup").to_string()
  })
}

fn restore_backup_at(
  game_dir: &Path,
  state_dir: &Path,
  name: &str,
) -> Result<usize, String> {
  if name.is_empty()
    || name.contains('/')
    || name.contains('\\')
    || name.contains("..")
    || !name.starts_with("saves-")
    || !name.ends_with(".zip")
  {
    return Err(crate::tr!("Некорректное имя резервной копии", "Invalid backup name").to_string());
  }

  let archive_path = backups_dir(state_dir).join(name);
  let file = fs::File::open(&archive_path).map_err(|_| {
    crate::tr!("Резервная копия не найдена", "Backup not found").to_string()
  })?;
  let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

  let stamp = now_millis();
  let staging = game_dir.join(format!(".saves-restore-{stamp}"));
  if staging.exists() {
    let _ = fs::remove_dir_all(&staging);
  }
  fs::create_dir_all(&staging).map_err(|e| e.to_string())?;

  let extract = (|| -> Result<usize, String> {
    let mut restored = 0usize;
    for index in 0..archive.len() {
      let mut entry = archive.by_index(index).map_err(|e| e.to_string())?;
      let raw = entry.name().to_string();
      let trimmed = raw.trim_end_matches('/');
      let Some(relative) = trimmed.strip_prefix("saves/") else {
        return Err(crate::tr!("Повреждённая резервная копия", "Corrupt backup archive").to_string());
      };
      if relative.is_empty() {
        continue;
      }
      if !safe_content_path(relative) {
        return Err(crate::tr!("Повреждённая резервная копия", "Corrupt backup archive").to_string());
      }
      let target = staging.join(relative);
      if entry.is_dir() {
        fs::create_dir_all(&target).map_err(|e| e.to_string())?;
        continue;
      }
      if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
      }
      let mut output = fs::File::create(&target).map_err(|e| e.to_string())?;
      io::copy(&mut entry, &mut output).map_err(|e| e.to_string())?;
      restored += 1;
    }
    if restored == 0 {
      return Err(crate::tr!("В резервной копии нет сохранений", "The backup contains no saves").to_string());
    }
    Ok(restored)
  })();

  let restored = match extract {
    Ok(count) => count,
    Err(error) => {
      let _ = fs::remove_dir_all(&staging);
      return Err(error);
    }
  };

  let saves_dir = game_dir.join("saves");
  if has_saves(&saves_dir) {
    // Keep the current worlds before replacing them; a failed backup aborts the restore.
    create_backup_at(game_dir, state_dir, "saves-pre-restore")?;
  }

  let old = game_dir.join(format!(".saves-old-{stamp}"));
  let had_saves = saves_dir.exists();
  if had_saves {
    fs::rename(&saves_dir, &old).map_err(|e| {
      let _ = fs::remove_dir_all(&staging);
      e.to_string()
    })?;
  }

  if let Err(error) = fs::rename(&staging, &saves_dir) {
    if had_saves {
      let _ = fs::rename(&old, &saves_dir);
    }
    let _ = fs::remove_dir_all(&staging);
    return Err(error.to_string());
  }

  if had_saves {
    let _ = fs::remove_dir_all(&old);
  }

  Ok(restored)
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct ProfileState {
  #[serde(default)]
  fps_diagnostics: bool,
}

fn fps_state_path(state_dir: &Path) -> PathBuf {
  state_dir.join("profile.json")
}

fn read_fps_diagnostics(state_dir: &Path) -> bool {
  fs::read_to_string(fps_state_path(state_dir))
    .ok()
    .and_then(|raw| serde_json::from_str::<ProfileState>(&raw).ok())
    .map(|state| state.fps_diagnostics)
    .unwrap_or(false)
}

fn write_fps_diagnostics(state_dir: &Path, enabled: bool) -> Result<(), String> {
  fs::create_dir_all(state_dir).map_err(|e| e.to_string())?;
  let state = ProfileState { fps_diagnostics: enabled };
  fs::write(
    fps_state_path(state_dir),
    serde_json::to_string(&state).map_err(|e| e.to_string())?,
  )
  .map_err(|e| e.to_string())
}

/// Read by the launch path to pass the FPS overlay switch to the client mod.
pub(super) fn fps_diagnostics_enabled(state_dir: &Path) -> bool {
  read_fps_diagnostics(state_dir)
}

/// Writes the balanced default profile once; existing options are never overwritten.
pub(super) fn ensure_default_options(game_dir: &Path) -> Result<(), String> {
  let path = options_path(game_dir);
  if path.is_file() {
    return Ok(());
  }
  write_options(&path, &ProfileOptions::default())
}

fn load_profile_at(game_dir: &Path, state_dir: &Path, server: &str) -> ServerProfile {
  let path = options_path(game_dir);
  let mut options = read_options(&path);
  options.fps_diagnostics = read_fps_diagnostics(state_dir);
  ServerProfile {
    server: server.to_string(),
    options,
    options_exists: path.is_file(),
    saves: list_saves(game_dir),
    backups: list_backups(state_dir),
  }
}

fn preset_options(name: &str) -> Option<ProfileOptions> {
  let options = match name.trim().to_ascii_lowercase().as_str() {
    "performance" => ProfileOptions {
      render_distance: 8,
      simulation_distance: 5,
      max_fps: 120,
      graphics_mode: "fast".to_string(),
      particles: "minimal".to_string(),
      render_clouds: false,
      enable_vsync: false,
      gui_scale: 0,
      fps_diagnostics: false,
    },
    "balanced" => ProfileOptions::default(),
    "quality" => ProfileOptions {
      render_distance: 16,
      simulation_distance: 16,
      max_fps: 240,
      graphics_mode: "fabulous".to_string(),
      particles: "all".to_string(),
      render_clouds: true,
      enable_vsync: true,
      gui_scale: 0,
      fps_diagnostics: false,
    },
    _ => return None,
  };

  Some(options)
}

fn same_profile_options(left: &ProfileOptions, right: &ProfileOptions) -> bool {
  left.render_distance == right.render_distance
    && left.simulation_distance == right.simulation_distance
    && left.max_fps == right.max_fps
    && left.graphics_mode == right.graphics_mode
    && left.particles == right.particles
    && left.render_clouds == right.render_clouds
    && left.enable_vsync == right.enable_vsync
    && left.gui_scale == right.gui_scale
}

fn preset_name(options: &ProfileOptions) -> &'static str {
  for name in ["performance", "balanced", "quality"] {
    if let Some(preset) = preset_options(name) {
      if same_profile_options(options, &preset) {
        return name;
      }
    }
  }

  "custom"
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ProfileSummary {
  preset: String,
  fps_diagnostics: bool,
  shader_enabled: bool,
  active_shader: Option<String>,
}

pub(crate) fn panel_profile(server: &str) -> Option<ProfileSummary> {
  if !super::valid_server_id(server) {
    return None;
  }

  let game_dir = game_dir_for(server);
  let state_dir = state_dir_for(server);
  let profile = load_profile_at(&game_dir, &state_dir, server);
  let packs = load_packs_state(server);

  Some(ProfileSummary {
    preset: preset_name(&profile.options).to_string(),
    fps_diagnostics: profile.options.fps_diagnostics,
    shader_enabled: packs.shader_enabled && packs.active_shader.is_some(),
    active_shader: packs.active_shader,
  })
}

fn pending_profile_path(state_dir: &Path) -> PathBuf {
  state_dir.join("pending-profile.json")
}

#[derive(Serialize, Deserialize)]
struct PendingProfile {
  preset: String,
}

fn write_pending_profile(state_dir: &Path, preset: &str) -> Result<(), String> {
  fs::create_dir_all(state_dir).map_err(|e| e.to_string())?;
  let raw = serde_json::to_vec_pretty(&PendingProfile { preset: preset.to_string() }).map_err(|e| e.to_string())?;
  fs::write(pending_profile_path(state_dir), raw).map_err(|e| e.to_string())
}

fn clear_pending_profile(state_dir: &Path) {
  let _ = fs::remove_file(pending_profile_path(state_dir));
}

pub(super) fn apply_pending_profile(game_dir: &Path, state_dir: &Path) -> Result<(), String> {
  let Ok(raw) = fs::read_to_string(pending_profile_path(state_dir)) else {
    return Ok(());
  };
  let Ok(pending) = serde_json::from_str::<PendingProfile>(&raw) else {
    clear_pending_profile(state_dir);
    return Ok(());
  };
  let Some(mut options) = preset_options(&pending.preset) else {
    clear_pending_profile(state_dir);
    return Ok(());
  };

  options.fps_diagnostics = read_fps_diagnostics(state_dir);
  write_options(&options_path(game_dir), &options)?;
  clear_pending_profile(state_dir);
  Ok(())
}

/// Applies a named preset for a server even while its game is running. The
/// pending record makes the next launch rewrite options after the game exits
/// and can overwrite options.txt with its old in-memory copy.
pub(crate) fn apply_preset_for_signer(server: &str, preset: &str) -> Result<ProfileSummary, String> {
  let server = server.trim().to_ascii_lowercase();
  if !super::valid_server_id(&server) {
    return Err(crate::tr!("Некорректный сервер", "Invalid server").to_string());
  }
  let Some(mut options) = preset_options(preset) else {
    return Err(crate::tr!("Неизвестный профиль", "Unknown profile").to_string());
  };

  let game_dir = game_dir_for(&server);
  let state_dir = state_dir_for(&server);
  options.fps_diagnostics = read_fps_diagnostics(&state_dir);
  write_options(&options_path(&game_dir), &options)?;
  write_pending_profile(&state_dir, preset)?;

  panel_profile(&server).ok_or_else(|| crate::tr!("Не удалось прочитать профиль", "Could not read profile").to_string())
}

fn game_running_error() -> String {
  crate::tr!("Закройте игру перед изменением профиля", "Close the game before changing the server profile").to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PackItem {
  name: String,
  size: u64,
  is_dir: bool,
  enabled: bool,
  managed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PacksState {
  resource_packs: Vec<PackItem>,
  shader_packs: Vec<PackItem>,
  shader_enabled: bool,
  active_shader: Option<String>,
}

fn safe_pack_name(name: &str) -> bool {
  !name.is_empty()
    && name.len() <= 128
    && name != "."
    && name != ".."
    && !name.contains(['/', '\\'])
}

fn managed_resource_pack(server: &str, dir: &Path) -> Option<String> {
  let preferred = crate::pack::managed_pack_name(Some(server));
  if dir.join(&preferred).exists() {
    Some(preferred)
  } else if dir.join("generated.zip").exists() {
    Some("generated.zip".to_string())
  } else {
    None
  }
}

fn list_pack_items(dir: &Path, shader: bool) -> Vec<(String, u64, bool)> {
  let mut items: Vec<(String, u64, bool)> = fs::read_dir(dir)
    .into_iter()
    .flatten()
    .flatten()
    .filter_map(|entry| {
      let name = entry.file_name().to_string_lossy().to_string();
      if !safe_pack_name(&name) {
        return None;
      }
      let path = entry.path();
      let is_dir = path.is_dir();
      if !is_dir && !path.is_file() {
        return None;
      }
      if shader && !is_dir && (!name.ends_with(".zip") || name.ends_with(".txt")) {
        return None;
      }
      if !shader && !is_dir && !name.ends_with(".zip") {
        return None;
      }
      let size = if is_dir { directory_size(&path) } else { path.metadata().map(|meta| meta.len()).unwrap_or(0) };
      Some((name, size, is_dir))
    })
    .collect();
  items.sort_by(|a, b| a.0.cmp(&b.0));
  items
}

fn read_iris_properties(game_dir: &Path) -> (bool, Option<String>) {
  let path = game_dir.join("config").join("iris.properties");
  let raw = fs::read_to_string(path).unwrap_or_default();
  let mut enabled = false;
  let mut shader = None;

  for line in raw.lines() {
    if let Some(value) = line.strip_prefix("enableShaders=") {
      enabled = value.trim().eq_ignore_ascii_case("true");
    } else if let Some(value) = line.strip_prefix("shaderPack=") {
      let value = value.trim();
      if !value.is_empty() {
        shader = Some(value.to_string());
      }
    }
  }

  (enabled, shader)
}

fn write_iris_properties(game_dir: &Path, enabled: bool, shader: Option<&str>) -> Result<(), String> {
  let path = game_dir.join("config").join("iris.properties");
  let existing = fs::read_to_string(&path).unwrap_or_default();
  let mut lines: Vec<String> = existing
    .lines()
    .filter(|line| {
      !line.trim_start().starts_with("enableShaders=") && !line.trim_start().starts_with("shaderPack=")
    })
    .map(str::to_string)
    .collect();
  lines.push(format!("enableShaders={enabled}"));
  lines.push(format!("shaderPack={}", shader.unwrap_or("")));

  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  fs::write(&path, format!("{}\n", lines.join("\n"))).map_err(|e| e.to_string())
}

fn load_packs_state(server: &str) -> PacksState {
  let game_dir = game_dir_for(server);
  let resources = game_dir.join("resourcepacks");
  let shaders = game_dir.join("shaderpacks");
  let enabled_entries = crate::pack::resource_packs(Some(server));
  let managed = managed_resource_pack(server, &resources);

  let resource_packs = list_pack_items(&resources, false)
    .into_iter()
    .map(|(name, size, is_dir)| {
      let managed_item = managed.as_deref() == Some(name.as_str());
      let enabled = managed_item
        || enabled_entries.iter().any(|entry| entry == &format!("file/{name}"));
      PackItem { name, size, is_dir, enabled, managed: managed_item }
    })
    .collect();

  let (shader_enabled, active_shader) = read_iris_properties(&game_dir);
  // A stale iris.properties entry must not block pack toggles or show a missing file as active.
  let active_shader = active_shader.filter(|name| safe_pack_name(name) && shaders.join(name).exists());
  let shader_packs = list_pack_items(&shaders, true)
    .into_iter()
    .map(|(name, size, is_dir)| {
      let enabled = active_shader.as_deref() == Some(name.as_str());
      PackItem { name, size, is_dir, enabled, managed: false }
    })
    .collect();

  PacksState { resource_packs, shader_packs, shader_enabled, active_shader }
}

#[tauri::command]
pub fn packs_get(server: Option<String>) -> Result<PacksState, String> {
  let server = normalize_server(server)?;
  Ok(load_packs_state(&server))
}

#[tauri::command]
pub fn packs_set(
  server: Option<String>,
  resource_packs: Vec<String>,
  shader_pack: Option<String>,
  shader_enabled: bool,
) -> Result<PacksState, String> {
  if super::running_pid().is_some() {
    return Err(game_running_error());
  }

  let server = normalize_server(server)?;
  let game_dir = game_dir_for(&server);
  let shader = shader_pack.filter(|name| !name.is_empty());
  if let Some(name) = &shader {
    if !safe_pack_name(name) || !game_dir.join("shaderpacks").join(name).exists() {
      return Err(crate::tr!("Шейдер-пак не найден", "Shader pack not found").to_string());
    }
  }

  let resources = game_dir.join("resourcepacks");
  let existing = crate::pack::resource_packs(Some(&server));
  let mut entries: Vec<String> = existing.into_iter().filter(|entry| !entry.starts_with("file/")).collect();

  for name in resource_packs {
    if name.is_empty() || !safe_pack_name(&name) || !resources.join(&name).exists() {
      continue;
    }
    let entry = format!("file/{name}");
    if !entries.iter().any(|item| item == &entry) {
      entries.push(entry);
    }
  }

  if let Some(managed) = managed_resource_pack(&server, &resources) {
    let entry = format!("file/{managed}");
    if !entries.iter().any(|item| item == &entry) {
      entries.push(entry);
    }
  }
  crate::pack::set_resource_packs(Some(&server), &entries)?;
  write_iris_properties(&game_dir, shader_enabled && shader.is_some(), shader.as_deref())?;

  Ok(load_packs_state(&server))
}

#[tauri::command]
pub fn profile_get(server: Option<String>) -> Result<ServerProfile, String> {
  let server = normalize_server(server)?;
  Ok(load_profile_at(&game_dir_for(&server), &state_dir_for(&server), &server))
}

#[tauri::command]
pub fn profile_save(server: Option<String>, options: ProfileOptions) -> Result<ServerProfile, String> {
  if super::running_pid().is_some() {
    return Err(game_running_error());
  }
  let server = normalize_server(server)?;
  let options = options.validate()?;
  let game_dir = game_dir_for(&server);
  let state_dir = state_dir_for(&server);
  write_options(&options_path(&game_dir), &options)?;
  write_fps_diagnostics(&state_dir, options.fps_diagnostics)?;
  clear_pending_profile(&state_dir);
  Ok(load_profile_at(&game_dir, &state_dir, &server))
}

#[tauri::command]
pub fn profile_reset(server: Option<String>) -> Result<ServerProfile, String> {
  if super::running_pid().is_some() {
    return Err(game_running_error());
  }
  let server = normalize_server(server)?;
  let options = ProfileOptions::default();
  let game_dir = game_dir_for(&server);
  let state_dir = state_dir_for(&server);
  write_options(&options_path(&game_dir), &options)?;
  write_fps_diagnostics(&state_dir, options.fps_diagnostics)?;
  clear_pending_profile(&state_dir);
  Ok(load_profile_at(&game_dir, &state_dir, &server))
}

#[tauri::command]
pub fn profile_open_folder(server: Option<String>) -> Result<(), String> {
  let server = normalize_server(server)?;
  let dir = game_dir_for(&server);
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

  let mut command = if cfg!(target_os = "macos") {
    let mut command = std::process::Command::new("open");
    command.arg(&dir);
    command
  } else if cfg!(windows) {
    let mut command = std::process::Command::new("explorer");
    no_console(&mut command);
    command.arg(&dir);
    command
  } else {
    let mut command = std::process::Command::new("xdg-open");
    command.arg(&dir);
    command
  };

  command
    .status()
    .map_err(|e| format!("{} {}: {e}", crate::tr!("Не удалось открыть", "Failed to open"), dir.display()))?;
  Ok(())
}

#[tauri::command]
pub fn profile_backup_saves(server: Option<String>) -> Result<ServerProfile, String> {
  if super::running_pid().is_some() {
    return Err(game_running_error());
  }
  let server = normalize_server(server)?;
  let game_dir = game_dir_for(&server);
  let state_dir = state_dir_for(&server);
  create_backup_at(&game_dir, &state_dir, "saves")?;
  Ok(load_profile_at(&game_dir, &state_dir, &server))
}

#[tauri::command]
pub fn profile_restore_saves(server: Option<String>, name: String) -> Result<ServerProfile, String> {
  if super::running_pid().is_some() {
    return Err(game_running_error());
  }
  let server = normalize_server(server)?;
  let game_dir = game_dir_for(&server);
  let state_dir = state_dir_for(&server);
  restore_backup_at(&game_dir, &state_dir, &name)?;
  Ok(load_profile_at(&game_dir, &state_dir, &server))
}

#[cfg(test)]
mod tests {
  use super::*;

  fn temp_dir(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
      "janus-profile-{name}-{}-{}",
      std::process::id(),
      now_millis()
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
  }

  #[test]
  fn options_roundtrip_preserves_unmanaged_lines() {
    let root = temp_dir("options");
    let path = options_path(&root);
    fs::write(
      &path,
      "version:3465\nrenderDistance:10\nkey_key.forward:key.keyboard.w\nresourcePacks:[\"file/generated.zip\"]\n",
    )
    .unwrap();

    let parsed = read_options(&path);
    assert_eq!(parsed.render_distance, 10);
    assert_eq!(parsed.graphics_mode, "fancy");
    assert!(parsed.enable_vsync);

    let next = ProfileOptions {
      render_distance: 16,
      simulation_distance: 8,
      max_fps: 144,
      graphics_mode: "fast".to_string(),
      particles: "minimal".to_string(),
      render_clouds: false,
      enable_vsync: false,
      gui_scale: 2,
      fps_diagnostics: false,
    }
    .validate()
    .unwrap();
    write_options(&path, &next).unwrap();

    let raw = fs::read_to_string(&path).unwrap();
    assert!(raw.contains("renderDistance:16"));
    assert!(raw.contains("graphicsMode:0"));
    assert!(raw.contains("particles:2"));
    assert!(raw.contains("renderClouds:\"false\""));
    assert!(raw.contains("key_key.forward:key.keyboard.w"));
    assert!(raw.contains("resourcePacks:[\"file/generated.zip\"]"));
    assert_eq!(read_options(&path), next);

    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn rejects_out_of_range_options() {
    let bad = ProfileOptions { render_distance: 64, ..Default::default() };
    assert!(bad.validate().is_err());

    let bad_mode = ProfileOptions { graphics_mode: "ultra".to_string(), ..Default::default() };
    assert!(bad_mode.validate().is_err());
  }

  #[test]
  fn backup_and_restore_keeps_current_saves_in_auto_backup() {
    let root = temp_dir("backup");
    let game = root.join("game");
    let state = root.join("state");
    fs::create_dir_all(game.join("saves/World")).unwrap();
    fs::write(game.join("saves/World/level.dat"), b"old").unwrap();

    let backup = create_backup_at(&game, &state, "saves").unwrap();
    assert_eq!(backup.saves, 1);
    assert!(state.join("backups").join(&backup.name).is_file());

    fs::write(game.join("saves/World/level.dat"), b"new").unwrap();
    fs::create_dir_all(game.join("saves/Other")).unwrap();
    fs::write(game.join("saves/Other/level.dat"), b"other").unwrap();

    let restored = restore_backup_at(&game, &state, &backup.name).unwrap();
    assert_eq!(restored, 1);
    assert_eq!(fs::read(game.join("saves/World/level.dat")).unwrap(), b"old");
    assert!(!game.join("saves/Other").exists());

    let backups = list_backups(&state);
    assert!(backups.iter().any(|item| item.name.starts_with("saves-pre-restore-")));
    assert!(backups.len() >= 2);

    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn default_options_written_once_and_fps_state_roundtrips() {
    let root = temp_dir("defaults");
    let game = root.join("game");
    let state = root.join("state");

    ensure_default_options(&game).unwrap();
    let path = options_path(&game);
    assert!(path.is_file());
    assert_eq!(read_options(&path), ProfileOptions::default());

    fs::write(&path, "renderDistance:20\n").unwrap();
    ensure_default_options(&game).unwrap();
    assert!(fs::read_to_string(&path).unwrap().contains("renderDistance:20"));

    assert!(!read_fps_diagnostics(&state));
    write_fps_diagnostics(&state, true).unwrap();
    assert!(read_fps_diagnostics(&state));

    let _ = fs::remove_dir_all(&root);
  }
}
