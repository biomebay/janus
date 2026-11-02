//! Launcher self-update through `tauri-plugin-updater`.
//!
//! The endpoint and the public key are baked into the binary by `tools/build`
//! (`--config` + `FASBERRY_UPDATER_ENABLED`), so the launcher itself never talks
//! to the bucket: it reads `<api>/releases/<channel>/latest.json` and follows the
//! signed artifact URL from there.

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

/// Payload of the `update-available` event and of the `check_update` command.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
  pub version: String,
  pub current_version: String,
  pub notes: String,
}

/// Update checks only make sense when the build carries an endpoint and a key.
fn updater_enabled() -> bool {
  option_env!("FASBERRY_UPDATER_ENABLED").is_some()
}

async fn check_inner(app: &AppHandle) -> Result<Option<UpdateInfo>, String> {
  if !updater_enabled() {
    return Ok(None);
  }

  let updater = app.updater().map_err(|error| error.to_string())?;
  let update = updater.check().await.map_err(|error| error.to_string())?;

  Ok(update.map(|update| UpdateInfo {
    version: update.version,
    current_version: update.current_version,
    notes: update.body.unwrap_or_default(),
  }))
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<UpdateInfo>, String> {
  check_inner(&app).await
}

/// Downloads, verifies and installs the pending update. Returns the installed
/// version; the UI decides when to restart (a running game must not be killed).
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<String, String> {
  if !updater_enabled() {
    return Err("updater is not configured in this build".into());
  }

  let updater = app.updater().map_err(|error| error.to_string())?;
  let update = updater
    .check()
    .await
    .map_err(|error| error.to_string())?
    .ok_or("no update available")?;

  let version = update.version.clone();

  update
    .download_and_install(|_chunk, _total| {}, || {})
    .await
    .map_err(|error| error.to_string())?;

  Ok(version)
}

#[tauri::command]
pub fn restart_launcher(app: AppHandle) {
  app.restart();
}

/// Background check at startup: the UI shows a toast when an update exists.
pub fn spawn_startup_check(app: AppHandle) {
  if cfg!(debug_assertions) || !updater_enabled() {
    return;
  }

  tauri::async_runtime::spawn(async move {
    match check_inner(&app).await {
      Ok(Some(info)) => {
        let _ = app.emit("update-available", info);
      }
      Ok(None) => {}
      Err(error) => crate::diag::error(format!("update check failed: {error}")),
    }
  });
}

#[cfg(test)]
mod tests {
  use super::*;

  /// Tauri deserializes the plugin section on startup and a missing section used
  /// to abort the app: `pubkey` has no serde default, so `null` did not parse.
  #[test]
  fn the_shipped_updater_section_parses() {
    let section = serde_json::json!({ "pubkey": "", "endpoints": [] });
    let config: tauri_plugin_updater::Config = serde_json::from_value(section).unwrap();

    assert!(config.pubkey.is_empty());
    assert!(config.endpoints.is_empty());
  }

  #[test]
  fn a_missing_section_does_not_parse() {
    // Documents why `tauri.conf.json` always carries `plugins.updater`.
    assert!(serde_json::from_value::<tauri_plugin_updater::Config>(serde_json::Value::Null).is_err());
  }
}
