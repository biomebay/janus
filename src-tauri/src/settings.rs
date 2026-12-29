use crate::common::{get_game_dir, launcher_dir, no_console, resolve_java, set_game_dir, set_java_path};
use crate::tr;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

const DEFAULT_BACKGROUND_ID: i64 = 0;
const MAX_BACKGROUND_BYTES: usize = 32 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct BackgroundChoice {
  id: i64,
  url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackgroundImage {
  pub id: i64,
  pub url: String,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub local_path: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct AppSettings {
  #[serde(default)]
  background: Option<BackgroundChoice>,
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

fn default_background_url() -> String {
  format!("{}/static/arts/8332de192322939.webp", crate::common::volume_base())
}

fn backgrounds_dir() -> PathBuf {
  launcher_dir().join("backgrounds")
}

fn find_cached_background(id: i64) -> Option<PathBuf> {
  let prefix = format!("bg-{id}.");

  for entry in fs::read_dir(backgrounds_dir()).ok()?.flatten() {
    if entry.file_name().to_string_lossy().starts_with(&prefix) && entry.path().is_file() {
      return Some(entry.path());
    }
  }

  None
}

fn image_extension(url: &str, content_type: Option<&str>) -> &'static str {
  let mime = content_type
    .unwrap_or("")
    .split(';')
    .next()
    .unwrap_or("")
    .trim()
    .to_ascii_lowercase();

  match mime.as_str() {
    "image/png" => return "png",
    "image/jpeg" => return "jpg",
    "image/webp" => return "webp",
    "image/gif" => return "gif",
    "image/avif" => return "avif",
    _ => {}
  }

  let clean = url.split(['?', '#']).next().unwrap_or(url);
  let ext = clean
    .rsplit('/')
    .next()
    .and_then(|name| name.rsplit_once('.').map(|(_, ext)| ext))
    .unwrap_or("")
    .to_ascii_lowercase();

  match ext.as_str() {
    "png" => "png",
    "jpg" | "jpeg" => "jpg",
    "webp" => "webp",
    "gif" => "gif",
    "avif" => "avif",
    _ => "png",
  }
}

async fn cache_background(id: i64, url: &str) -> Result<BackgroundImage, String> {
  if let Some(path) = find_cached_background(id) {
    return Ok(BackgroundImage {
      id,
      url: url.to_string(),
      local_path: Some(path.display().to_string()),
    });
  }

  let response = crate::common::http_get(url).await?;

  if !response.status().is_success() {
    return Err(format!("background download failed: HTTP {}", response.status()));
  }

  let content_type = response
    .headers()
    .get(reqwest::header::CONTENT_TYPE)
    .and_then(|value| value.to_str().ok());
  let extension = image_extension(url, content_type);
  let bytes = response
    .bytes()
    .await
    .map_err(|error| crate::diag::describe_reqwest(url, &error))?;

  if bytes.is_empty() {
    return Err("background image is empty".to_string());
  }
  if bytes.len() > MAX_BACKGROUND_BYTES {
    return Err("background image is too large".to_string());
  }

  let dir = backgrounds_dir();
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

  let path = dir.join(format!("bg-{id}.{extension}"));
  let temp = dir.join(format!("bg-{id}.{extension}.part"));
  fs::write(&temp, &bytes).map_err(|e| e.to_string())?;

  if path.exists() {
    let _ = fs::remove_file(&path);
  }

  fs::rename(&temp, &path)
    .or_else(|_| {
      fs::copy(&temp, &path).map(|_| {
        let _ = fs::remove_file(&temp);
      })
    })
    .map_err(|e| e.to_string())?;

  Ok(BackgroundImage {
    id,
    url: url.to_string(),
    local_path: Some(path.display().to_string()),
  })
}

#[tauri::command]
pub async fn settings_bgimg_get() -> Option<BackgroundImage> {
  let choice = read_settings().background.unwrap_or(BackgroundChoice {
    id: DEFAULT_BACKGROUND_ID,
    url: default_background_url(),
  });

  match cache_background(choice.id, &choice.url).await {
    Ok(cached) => Some(cached),
    Err(error) => {
      crate::diag::warn(format!("background cache failed: {error}"));
      Some(BackgroundImage { id: choice.id, url: choice.url, local_path: None })
    }
  }
}

#[tauri::command]
pub async fn settings_bgimg_set(id: i64, url: String) -> Result<BackgroundImage, String> {
  let cached = cache_background(id, &url).await?;
  let mut settings = read_settings();
  settings.background = Some(BackgroundChoice { id, url });
  write_settings(&settings)?;
  Ok(cached)
}

#[tauri::command]
pub fn settings_game_dir() -> String {
  get_game_dir().display().to_string()
}

#[tauri::command]
pub fn settings_game_dir_set(path: String) -> Result<String, String> {
  set_game_dir(Some(&path)).map(|dir| dir.display().to_string())
}

#[tauri::command]
pub fn system_memory_mb() -> u64 {
  let mut system = sysinfo::System::new();
  system.refresh_memory();
  system.total_memory() / 1024 / 1024
}

#[tauri::command]
pub fn settings_java_get() -> String {
  resolve_java()
}

fn java_works(path: &str) -> Result<(), String> {
  let mut command = std::process::Command::new(path);
  no_console(&mut command);
  crate::common::clear_java_env(&mut command);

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

#[tauri::command]
pub fn settings_locale_set(app: tauri::AppHandle, locale: String) -> Result<String, String> {
  crate::i18n::set_locale(&locale);
  crate::common::set_locale_setting(&locale)?;
  crate::rebuild_tray_menu(&app);
  Ok(locale)
}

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
