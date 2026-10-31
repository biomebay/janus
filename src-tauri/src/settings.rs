use crate::common::{get_game_dir, launcher_dir, no_console, resolve_java, set_game_dir, set_java_path};
use crate::tr;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackgroundImage {
  pub id: i64,
  pub url: String,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct AppSettings {
  #[serde(default)]
  background: Option<BackgroundImage>,
}

fn settings_path() -> PathBuf {
  launcher_dir().join("settings.json")
}

fn read_settings() -> AppSettings {
  if let Ok(raw) = fs::read_to_string(settings_path()) {
    return serde_json::from_str(&raw).unwrap_or_default();
  }

  // Older builds kept settings inside the game directory; pick them up once.
  let legacy = get_game_dir().join("settings.json");

  if legacy != settings_path() {
    if let Ok(raw) = fs::read_to_string(&legacy) {
      let settings: AppSettings = serde_json::from_str(&raw).unwrap_or_default();
      let _ = write_settings(&settings);
      return settings;
    }
  }

  AppSettings::default()
}

fn write_settings(settings: &AppSettings) -> Result<(), String> {
  let path = settings_path();

  if let Some(dir) = path.parent() {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  }

  let raw = serde_json::to_vec_pretty(settings).map_err(|e| e.to_string())?;
  fs::write(&path, raw).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn settings_bgimg_get() -> Option<BackgroundImage> {
  read_settings().background
}

/// Persists the chosen launcher background so it survives restarts.
#[tauri::command]
pub fn settings_bgimg_set(id: i64, url: String) -> Result<(), String> {
  let mut settings = read_settings();
  settings.background = Some(BackgroundImage { id, url });
  write_settings(&settings)
}

#[tauri::command]
pub fn settings_game_dir() -> String {
  get_game_dir().display().to_string()
}

/// Points the launcher at another install location. An empty path resets to the
/// default directory.
#[tauri::command]
pub fn settings_game_dir_set(path: String) -> Result<String, String> {
  set_game_dir(Some(&path)).map(|dir| dir.display().to_string())
}

/// JRE used to launch the game (configured or auto-detected).
#[tauri::command]
pub fn settings_java_get() -> String {
  resolve_java()
}

fn java_works(path: &str) -> Result<(), String> {
  let mut command = std::process::Command::new(path);
  no_console(&mut command);

  let output = command
    .arg("-version")
    .output()
    .map_err(|e| format!("{} {path}: {e}", tr!("Не удалось запустить", "Failed to run")))?;

  if output.status.success() {
    Ok(())
  } else {
    Err(format!("{path} {}", tr!("не запускается как Java", "does not run as Java")))
  }
}

/// Stores a JRE path. Empty/null resets to auto-detection, both are verified.
#[tauri::command]
pub fn settings_java_set(path: Option<String>) -> Result<String, String> {
  let candidate = match path.as_deref().map(str::trim).filter(|value| !value.is_empty()) {
    Some(value) => value.to_string(),
    None => resolve_java(),
  };

  java_works(&candidate)?;

  if path.as_deref().map(str::trim).filter(|value| !value.is_empty()).is_some() {
    set_java_path(Some(&candidate))
  } else {
    set_java_path(None)
  }
}

/// Stores the UI locale so Rust messages match the frontend.
#[tauri::command]
pub fn settings_locale_set(locale: String) -> Result<String, String> {
  crate::i18n::set_locale(&locale);
  crate::common::set_locale_setting(&locale)?;
  Ok(locale)
}

/// Opens the game directory in Finder or Explorer.
#[tauri::command]
pub fn settings_game_dir_open() -> Result<(), String> {
  let dir = get_game_dir();
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

  let mut command = if cfg!(target_os = "macos") {
    let mut command = std::process::Command::new("open");
    command.arg(&dir);
    command
  } else if cfg!(target_os = "windows") {
    let mut command = std::process::Command::new("explorer");
    crate::common::no_console(&mut command);
    command.arg(&dir);
    command
  } else {
    let mut command = std::process::Command::new("xdg-open");
    command.arg(&dir);
    command
  };

  let status = command.status();

  status.map_err(|e| format!("{} {}: {e}", tr!("Не удалось открыть", "Failed to open"), dir.display()))?;
  Ok(())
}
