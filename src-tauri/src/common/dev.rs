//! Local development override for the client mod jar (no manifest publish).

use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

const ENV_VAR: &str = "BIOMEBAY_DEV_CLIENT_MOD";
const PREFIX: &str = "biomebay-client-";

pub(crate) fn dev_client_mod_override_enabled() -> bool {
  std::env::var_os(ENV_VAR).is_some_and(|value| !value.is_empty())
}

fn is_client_mod_jar(name: &str) -> bool {
  name.starts_with(PREFIX) && name.ends_with(".jar")
}

fn resolve_jar(raw: &Path) -> Result<PathBuf, String> {
  if raw.is_file() {
    if raw
      .extension()
      .is_some_and(|ext| ext.eq_ignore_ascii_case("jar"))
    {
      return Ok(raw.to_path_buf());
    }
    return Err(format!(
      "{ENV_VAR}: {}: {}",
      raw.display(),
      crate::tr!("ожидается .jar", "expected a .jar file")
    ));
  }

  if raw.is_dir() {
    let mut jars: Vec<(SystemTime, PathBuf)> = fs::read_dir(raw)
      .map_err(|error| format!("{ENV_VAR}: {}: {error}", raw.display()))?
      .flatten()
      .map(|entry| entry.path())
      .filter(|path| {
        path.is_file()
          && path
            .file_name()
            .map(|name| is_client_mod_jar(&name.to_string_lossy()))
            .unwrap_or(false)
      })
      .map(|path| {
        let modified = fs::metadata(&path)
          .and_then(|meta| meta.modified())
          .unwrap_or(SystemTime::UNIX_EPOCH);
        (modified, path)
      })
      .collect();
    jars.sort_by(|left, right| right.0.cmp(&left.0).then_with(|| left.1.cmp(&right.1)));

    return jars
      .into_iter()
      .next()
      .map(|(_, path)| path)
      .ok_or_else(|| {
        format!(
          "{ENV_VAR}: {}: {}",
          raw.display(),
          crate::tr!("не найден biomebay-client-*.jar", "no biomebay-client-*.jar found")
        )
      });
  }

  Err(format!(
    "{ENV_VAR}: {}: {}",
    raw.display(),
    crate::tr!("путь не найден", "path not found")
  ))
}

pub(crate) fn apply_dev_client_mod_at(
  game_dir: &Path,
  server: &str,
  source: &Path,
) -> Result<Option<PathBuf>, String> {
  let jar = resolve_jar(source)?;
  let file_name = jar
    .file_name()
    .map(|name| name.to_string_lossy().to_string())
    .ok_or_else(|| format!("{ENV_VAR}: invalid jar file name"))?;
  let mods_dir = crate::common::server_game_dir(game_dir, server).join("mods");
  fs::create_dir_all(&mods_dir).map_err(|error| format!("mods dir: {error}"))?;

  // Only the dev build of the client mod may stay in the fabric-scanned folder.
  for entry in fs::read_dir(&mods_dir).into_iter().flatten().flatten() {
    let name = entry.file_name().to_string_lossy().to_string();
    if is_client_mod_jar(&name) && name != file_name {
      let _ = fs::remove_file(entry.path());
    }
  }

  let target = mods_dir.join(&file_name);
  let same_file = fs::canonicalize(&jar)
    .ok()
    .zip(fs::canonicalize(&target).ok())
    .is_some_and(|(left, right)| left == right);

  if !same_file {
    fs::copy(&jar, &target).map_err(|error| format!("{ENV_VAR}: copy {}: {error}", jar.display()))?;
  }

  crate::diag::info(format!(
    "dev mod override: {} -> {}",
    jar.display(),
    target.display()
  ));
  Ok(Some(target))
}

pub(crate) fn apply_dev_client_mod(game_dir: &Path, server: &str) -> Result<Option<PathBuf>, String> {
  let Some(raw) = std::env::var_os(ENV_VAR).filter(|value| !value.is_empty()).map(PathBuf::from) else {
    return Ok(None);
  };
  apply_dev_client_mod_at(game_dir, server, &raw)
}

/// Absolute path of the dev client jar materialized in `servers/<id>/game/mods`.
pub(crate) fn dev_client_mod_installed(game_dir: &Path, server: &str) -> Option<PathBuf> {
  let raw = std::env::var_os(ENV_VAR).filter(|value| !value.is_empty()).map(PathBuf::from)?;
  let jar = resolve_jar(&raw).ok()?;
  let name = jar.file_name()?;
  let target = crate::common::server_game_dir(game_dir, server).join("mods").join(name);
  target.is_file().then_some(target)
}

#[cfg(test)]
mod tests {
  use super::*;

  fn temp_dir(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("janus-dev-mod-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    dir
  }

  #[test]
  fn dev_mod_replaces_old_client_jars_and_resolves_directory() {
    let root = temp_dir("apply");
    let source_dir = root.join("dist");
    fs::create_dir_all(&source_dir).unwrap();
    let jar = source_dir.join("biomebay-client-1.6.0.jar");
    fs::write(&jar, b"new-jar").unwrap();

    let mods = crate::common::server_game_dir(&root, "lobby").join("mods");
    fs::create_dir_all(&mods).unwrap();
    fs::write(mods.join("biomebay-client-1.5.2.jar"), b"old").unwrap();
    fs::write(mods.join("other-mod.jar"), b"keep").unwrap();

    let target = apply_dev_client_mod_at(&root, "lobby", &source_dir)
      .unwrap()
      .unwrap();

    assert_eq!(fs::read(&target).unwrap(), b"new-jar");
    assert!(!mods.join("biomebay-client-1.5.2.jar").exists());
    assert!(mods.join("other-mod.jar").exists());

    let _ = fs::remove_dir_all(&root);
  }
}
