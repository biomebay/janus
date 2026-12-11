use std::path::{Path, PathBuf};

use super::no_console;

pub const FOLDER_NAME: &str = ".biomebay";

static VERSION: std::sync::OnceLock<String> = std::sync::OnceLock::new();

/// Bundle version from the git tag, recorded once at startup. `CARGO_PKG_VERSION`
/// is a placeholder in this project, so it only serves as a fallback.
pub fn version() -> &'static str {
  VERSION.get().map(String::as_str).unwrap_or(env!("CARGO_PKG_VERSION"))
}

pub fn set_version(value: String) {
  let _ = VERSION.set(value);
}


/// Launcher config directory, independent of the game install location.
pub fn launcher_dir() -> PathBuf {
  directories::BaseDirs::new()
    .map(|base| base.config_dir().join(FOLDER_NAME))
    .unwrap_or_else(|| PathBuf::from(FOLDER_NAME))
}

#[derive(Default, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct LauncherConfig {
  #[serde(default)]
  game_dir: Option<String>,
  #[serde(default)]
  java_path: Option<String>,
  #[serde(default)]
  locale: Option<String>,
}

fn launcher_config_path() -> PathBuf {
  launcher_dir().join("config.json")
}

fn read_launcher_config() -> LauncherConfig {
  std::fs::read_to_string(launcher_config_path())
    .ok()
    .and_then(|raw| serde_json::from_str(&raw).ok())
    .unwrap_or_default()
}

fn write_launcher_config(config: &LauncherConfig) -> Result<(), String> {
  let path = launcher_config_path();

  if let Some(dir) = path.parent() {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  }

  let raw = serde_json::to_vec_pretty(config).map_err(|e| e.to_string())?;
  std::fs::write(&path, raw).map_err(|e| e.to_string())
}

fn expand_home(raw: &str) -> PathBuf {
  if let Some(rest) = raw.strip_prefix("~/") {
    if let Some(home) = directories::BaseDirs::new().map(|base| base.home_dir().to_path_buf()) {
      return home.join(rest);
    }
  }

  PathBuf::from(raw)
}

/// Game install directory: configured, or the launcher directory by default.
pub fn get_game_dir() -> PathBuf {
  read_launcher_config()
    .game_dir
    .map(|raw| expand_home(&raw))
    .filter(|path| !path.as_os_str().is_empty())
    .unwrap_or_else(launcher_dir)
}

fn java_binary() -> &'static str {
  if cfg!(windows) { "java.exe" } else { "java" }
}

fn java_candidates() -> Vec<PathBuf> {
  let mut candidates = Vec::new();

  if let Ok(home) = std::env::var("JAVA_HOME") {
    candidates.push(Path::new(&home).join("bin").join(java_binary()));
  }

  let roots: Vec<PathBuf> = if cfg!(windows) {
    ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
      .iter()
      .filter_map(|name| std::env::var(name).ok())
      .flat_map(|base| {
        ["Java", "Eclipse Adoptium", "Eclipse Foundation", "Zulu", "Microsoft", "Amazon Corretto", "BellSoft"]
          .iter()
          .map(move |vendor| Path::new(&base).join(vendor))
      })
      .collect()
  } else {
    vec![
      PathBuf::from("/Library/Java/JavaVirtualMachines"),
      PathBuf::from("/opt/homebrew/opt"),
      PathBuf::from("/usr/local/opt"),
    ]
  };

  for root in roots {
    let Ok(entries) = std::fs::read_dir(&root) else { continue };

    for entry in entries.flatten() {
      let base = entry.path();
      // macOS bundles keep the binary under Contents/Home, Windows vendored JDKs
      // put it in bin/ directly.
      candidates.push(base.join("Contents/Home/bin").join(java_binary()));
      candidates.push(base.join("bin").join(java_binary()));
      candidates.push(base.join("Contents/Home/jre/bin").join(java_binary()));
    }
  }

  candidates
}

/// Configured JRE, or the first usable one found on the machine.
pub fn resolve_java() -> String {
  if let Some(configured) = read_launcher_config().java_path {
    if !configured.trim().is_empty() {
      return configured;
    }
  }

  let candidates: Vec<PathBuf> = java_candidates()
    .into_iter()
    .filter(|path| path.is_file())
    .collect();

  // 1.20.4 needs 17+ and Fabric prefers 21. A stale JAVA_HOME on Java 8 would
  // otherwise win and the game would die with UnsupportedClassVersionError.
  candidates
    .iter()
    .find(|path| java_major(path).is_some_and(|major| major >= 17))
    .or_else(|| candidates.first())
    .map(|path| path.display().to_string())
    .unwrap_or_else(|| "java".to_string())
}

/// Best installed Java for `required`: an exact major first, then the oldest
/// newer one. A newer JVM runs an older Minecraft; an older one never does.
pub fn java_for_major(required: u32) -> Option<(PathBuf, u32)> {
  let mut candidates: Vec<PathBuf> = Vec::new();

  if let Some(configured) = read_launcher_config().java_path {
    let trimmed = configured.trim();
    if !trimmed.is_empty() {
      candidates.push(PathBuf::from(trimmed));
    }
  }

  candidates.extend(java_candidates().into_iter().filter(|path| path.is_file()));
  candidates.push(PathBuf::from(if cfg!(windows) { "java.exe" } else { "java" }));

  let mut best: Option<(PathBuf, u32)> = None;

  for path in candidates {
    let Some(major) = java_major(&path) else { continue };
    if major < required {
      continue;
    }

    match &best {
      None => best = Some((path, major)),
      Some((_, current)) if major < *current => best = Some((path, major)),
      // Same major: keep the first candidate.
      Some((_, current)) if major == *current => {}
      _ => {}
    }
  }

  if let Some((_, major)) = &best {
    if *major != required {
      crate::diag::warn(format!(
        "java {required}: using Java {major}; no exact match installed"
      ));
    }
  }

  best
}

/// Major version reported by `java -version`, if the binary answers at all.
pub fn java_major(path: &Path) -> Option<u32> {
  let mut command = std::process::Command::new(path);
  no_console(&mut command);

  let output = command.arg("-version").output().ok()?;
  let text = String::from_utf8_lossy(&output.stderr);

  parse_java_major(&text)
}

/// `openjdk version "1.8.0_402"` -> 8, `"21.0.1"` -> 21.
fn parse_java_major(text: &str) -> Option<u32> {
  let line = text.lines().next()?;
  let quoted = line.split('"').nth(1)?;
  let mut parts = quoted.split('.');

  let first = parts.next()?;

  if first == "1" {
    parts.next()?.parse().ok()
  } else {
    first.parse().ok()
  }
}

/// Locale saved by the UI; Russian is the default.
pub fn locale_setting() -> String {
  read_launcher_config().locale.unwrap_or_else(|| "ru".to_string())
}

pub fn set_locale_setting(code: &str) -> Result<(), String> {
  let mut config = read_launcher_config();
  config.locale = Some(code.to_string());
  write_launcher_config(&config)
}

/// Stores the JRE override. Empty path resets to auto-detection.
pub fn set_java_path(raw: Option<&str>) -> Result<String, String> {
  let mut config = read_launcher_config();

  match raw.map(str::trim).filter(|value| !value.is_empty()) {
    Some(value) => {
      let path = expand_home(value);
      if !path.is_file() {
        return Err(format!("{}: {}", crate::tr!("Не найден файл", "File not found"), path.display()));
      }
      config.java_path = Some(path.display().to_string());
      write_launcher_config(&config)?;
      Ok(path.display().to_string())
    }
    None => {
      config.java_path = None;
      write_launcher_config(&config)?;
      Ok(resolve_java())
    }
  }
}

/// Rejects manifest paths that could escape the game directory.
pub fn safe_content_path(path: &str) -> bool {
  !path.is_empty()
    && !path.starts_with('/')
    && !path.contains('\\')
    && !path.contains(':')
    && !path.split('/').any(|part| part.is_empty() || part == "." || part == "..")
}

pub fn free_disk_mb(path: &std::path::Path) -> Option<u64> {
  let disks = sysinfo::Disks::new_with_refreshed_list();
  let mut best: Option<(&std::path::Path, u64)> = None;

  for disk in disks.list() {
    let mount = disk.mount_point();

    if path.starts_with(mount) {
      let distance = mount.as_os_str().len();

      if best.map_or(true, |(current, _)| distance > current.as_os_str().len()) {
        best = Some((mount, disk.available_space()));
      }
    }
  }

  best.map(|(_, bytes)| bytes / 1024 / 1024)
}

/// Keeps a single previous copy when a log grows past `max_bytes`.
pub fn rotate_log(path: &std::path::Path, max_bytes: u64) {
  let Ok(meta) = std::fs::metadata(path) else { return };

  if meta.len() <= max_bytes {
    return;
  }

  let backup = path.with_extension("log.1");
  let _ = std::fs::remove_file(&backup);
  let _ = std::fs::rename(path, backup);
}

/// Stores the game directory override. Empty path resets to the default.
pub fn set_game_dir(raw: Option<&str>) -> Result<PathBuf, String> {
  let mut config = read_launcher_config();

  let dir = match raw.map(str::trim).filter(|value| !value.is_empty()) {
    Some(value) => {
      let dir = expand_home(value);
      std::fs::create_dir_all(&dir)
        .map_err(|e| format!("{} {}: {e}", crate::tr!("Не удалось создать", "Failed to create"), dir.display()))?;
      config.game_dir = Some(dir.display().to_string());
      dir
    }
    None => {
      config.game_dir = None;
      launcher_dir()
    }
  };

  write_launcher_config(&config)?;
  Ok(dir)
}
