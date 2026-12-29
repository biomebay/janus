//! Background install of one server's client, content and pack.

use super::catalog::{
  enforce_client_mod, record_server_install, resolve_target, sync_content, PlayTarget,
};
use super::install::{
  install_assets, install_client, install_libraries, install_loader, install_lock,
};
use crate::common::{emit_prefetch, ensure_not_cancelled, get_game_dir, Job, Sink};
use crate::pack::ensure_pack_enabled;
use crate::runtime::RuntimePaths;
use std::fs;
use std::path::Path;
use tauri::{AppHandle, Emitter};

#[derive(Clone, Default, serde::Serialize)]
pub struct PrefetchState {
  server: Option<String>,
  minecraft: Option<String>,
  running: bool,
  ready: bool,
  error: Option<String>,
}

fn prefetch_map() -> &'static std::sync::Mutex<std::collections::HashMap<String, PrefetchState>> {
  static MAP: std::sync::OnceLock<std::sync::Mutex<std::collections::HashMap<String, PrefetchState>>> =
    std::sync::OnceLock::new();

  MAP.get_or_init(|| std::sync::Mutex::new(std::collections::HashMap::new()))
}

fn prefetch_state(server: &str) -> Option<PrefetchState> {
  prefetch_map().lock().ok().and_then(|map| map.get(server).cloned())
}

fn prefetch_states() -> std::collections::HashMap<String, PrefetchState> {
  prefetch_map().lock().map(|map| map.clone()).unwrap_or_default()
}

fn set_prefetch(server: &str, state: PrefetchState) {
  if let Ok(mut map) = prefetch_map().lock() {
    map.insert(server.to_string(), state);
  }
}

#[tauri::command]
pub fn prefetch_status() -> std::collections::HashMap<String, PrefetchState> {
  prefetch_states()
}

#[tauri::command]
pub fn cancel_prefetch() {
  Job::Prefetch.request();
}

#[tauri::command]
pub async fn prefetch(app: AppHandle, server: Option<String>) -> Result<PrefetchState, String> {
  let game_dir = get_game_dir();
  let _ = fs::create_dir_all(&game_dir);

  let requested = server
    .as_deref()
    .map(|value| value.trim().to_ascii_lowercase())
    .filter(|value| super::valid_server_id(value));

  let target = match resolve_target(&app, &game_dir, requested.as_deref()).await {
    Ok(target) => target,
    Err(error) => {
      if let Some(key) = requested {
        let state = PrefetchState {
          server: Some(key.clone()),
          minecraft: None,
          running: false,
          ready: false,
          error: Some(error.clone()),
        };
        set_prefetch(&key, state.clone());
        let _ = app.emit("prefetch-error", error);
        return Ok(state);
      }

      return Err(error);
    }
  };
  let key = target.server.clone();

  if let Some(state) = prefetch_state(&key) {
    if state.running {
      return Ok(state);
    }
  }

  // Clear a stale cancel flag left by a previous prefetch.
  Job::Prefetch.reset();

  set_prefetch(
    &key,
    PrefetchState {
      server: Some(key.clone()),
      minecraft: Some(target.runtime.minecraft.clone()),
      running: true,
      ready: false,
      error: None,
    },
  );
  crate::diag::info(format!("prefetch start: {key}"));

  let result = prefetch_server(&app, &game_dir, &target).await;

  let state = match result {
    Ok(()) => PrefetchState {
      server: Some(key.clone()),
      minecraft: Some(target.runtime.minecraft.clone()),
      running: false,
      ready: true,
      error: None,
    },
    Err(error) => {
      crate::diag::warn(format!("prefetch failed: {key}: {error}"));
      let previous = prefetch_state(&key).unwrap_or_default();
      PrefetchState { running: false, ready: false, error: Some(error.clone()), ..previous }
    }
  };

  set_prefetch(&key, state.clone());

  match &state.error {
    None => {
      let _ = app.emit("prefetch-done", state.clone());
    }
    Some(error) => {
      let _ = app.emit("prefetch-error", error.clone());
    }
  }

  // Return the state (including errors) so the UI can show it on the right server.
  Ok(state)
}

async fn prefetch_server(app: &AppHandle, game_dir: &Path, target: &PlayTarget) -> Result<(), String> {
  let job = Job::Prefetch;
  let paths = RuntimePaths::new(game_dir, &target.runtime);

  crate::diag::info(format!(
    "prefetch: server={} runtime={}",
    target.server,
    target.runtime.key()
  ));

  let _install = install_lock().lock().await;
  ensure_not_cancelled(job)?;

  let sink = Sink::Server(target.server.clone());

  emit_prefetch(app, &target.server, format!("{}: {}", crate::tr!("Клиент", "Client"), target.runtime.minecraft), 5.0);
  let manifest = install_client(app, game_dir, &target.runtime, &paths, job, &sink, 5.0, 15.0).await?;
  install_loader(app, game_dir, &target.runtime, &paths, job, &sink, 15.0, 18.0).await?;
  install_libraries(app, game_dir, &manifest, &paths, job, &sink, 18.0, 35.0).await?;
  ensure_not_cancelled(job)?;

  emit_prefetch(app, &target.server, format!("Java {}", target.runtime.java_major), 35.0);
  crate::java::ensure_jre(app, game_dir, target.runtime.java_major, 35.0, 52.0, job, &sink).await?;
  ensure_not_cancelled(job)?;

  let content = sync_content(app, game_dir, Some(&target.server), &target.runtime.minecraft, job, &sink, 52.0, 68.0).await?;
  install_assets(app, game_dir, &manifest, job, &sink, 68.0, 90.0).await?;
  crate::common::apply_dev_client_mod(game_dir, &target.server)?;
  enforce_client_mod(game_dir, target, &content)?;

  emit_prefetch(app, &target.server, crate::tr!("Ресурс-пак…", "Resource pack…"), 90.0);
  ensure_pack_enabled(Some(&target.server))
    .map_err(|e| format!("{}: {e}", crate::tr!("Ресурс-пак", "Resource pack")))?;
  if let Err(error) = crate::pack::adopt_synced_pack(app, Some(&target.server)).await {
    crate::diag::warn(format!("pack meta: {error}"));
  }

  record_server_install(game_dir, target, &content);

  emit_prefetch(app, &target.server, crate::tr!("Готово", "Ready"), 100.0);
  crate::diag::info(format!(
    "prefetch ready: server={} runtime={}",
    target.server,
    target.runtime.key()
  ));

  Ok(())
}
