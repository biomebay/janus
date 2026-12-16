//! Launcher self-update via `tauri-plugin-updater`; manifest comes from the API.

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
  pub version: String,
  pub current_version: String,
  pub notes: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
  pub downloaded: u64,
  pub total: Option<u64>,
}

fn updater_enabled() -> bool {
  crate::common::UPDATER_ENABLED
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

/// Installs the pending update; the UI decides when to restart.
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
  let handle = app.clone();

  let mut downloaded = 0u64;

  update
    .download_and_install(
      |chunk, total| {
        downloaded = downloaded.saturating_add(chunk as u64);
        let _ = handle.emit("update-progress", UpdateProgress { downloaded, total });
      },
      || {},
    )
    .await
    .map_err(|error| error.to_string())?;

  Ok(version)
}

#[tauri::command]
pub fn restart_launcher(app: AppHandle) {
  app.restart();
}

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
  /// Missing updater config used to abort startup; `pubkey` has no serde default.
  #[test]
  fn the_shipped_updater_section_parses() {
    let section = serde_json::json!({ "pubkey": "", "endpoints": [] });
    let config: tauri_plugin_updater::Config = serde_json::from_value(section).unwrap();

    assert!(config.pubkey.is_empty());
    assert!(config.endpoints.is_empty());
  }

  #[test]
  fn a_missing_section_does_not_parse() {
    assert!(serde_json::from_value::<tauri_plugin_updater::Config>(serde_json::Value::Null).is_err());
  }
}
