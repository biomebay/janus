mod auth;
mod commands;
mod common;
mod diag;
mod i18n;
mod java;
mod mojang;
mod pack;
mod redact;
mod retry;
mod runtime;
mod settings;
mod update;

use serde::Deserialize;
use std::sync::{Mutex, OnceLock};
use tauri::menu::{
  CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu,
};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TrayServer {
  id: String,
  name: String,
  #[serde(default)]
  online: u32,
  #[serde(default)]
  max: u32,
  #[serde(default)]
  available: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TraySyncPayload {
  #[serde(default)]
  authenticated: bool,
  #[serde(default)]
  nickname: String,
  #[serde(default)]
  selected_server: Option<String>,
  #[serde(default)]
  servers: Vec<TrayServer>,
  #[serde(default = "default_tray_status")]
  status_kind: String,
  #[serde(default)]
  status_server: Option<String>,
  #[serde(default)]
  status_percent: Option<u8>,
}

fn default_tray_status() -> String {
  "idle".to_string()
}

impl Default for TraySyncPayload {
  fn default() -> Self {
    Self {
      authenticated: false,
      nickname: String::new(),
      selected_server: None,
      servers: Vec::new(),
      status_kind: default_tray_status(),
      status_server: None,
      status_percent: None,
    }
  }
}

fn tray_state() -> TraySyncPayload {
  static STATE: OnceLock<Mutex<TraySyncPayload>> = OnceLock::new();

  STATE
    .get_or_init(|| Mutex::new(TraySyncPayload::default()))
    .lock()
    .map(|state| state.clone())
    .unwrap_or_default()
}

fn set_tray_state(state: TraySyncPayload) {
  static STATE: OnceLock<Mutex<TraySyncPayload>> = OnceLock::new();

  if let Ok(mut guard) = STATE.get_or_init(|| Mutex::new(TraySyncPayload::default())).lock() {
    *guard = state;
  }
}

fn selected_server_name(state: &TraySyncPayload) -> Option<String> {
  let id = state.selected_server.as_ref()?;
  state.servers.iter().find(|server| &server.id == id).map(|server| server.name.clone())
}

fn tray_status_text(state: &TraySyncPayload) -> String {
  let english = crate::i18n::is_en();
  let in_game = crate::commands::running_pid().is_some();

  if in_game {
    let name = state
      .status_server
      .clone()
      .or_else(|| selected_server_name(state))
      .unwrap_or_else(|| if english { "game".into() } else { "игра".into() });

    return if english { format!("In game: {name}") } else { format!("В игре: {name}") };
  }

  match state.status_kind.as_str() {
    "preparing" => {
      let name = state.status_server.clone().unwrap_or_default();
      let percent = state.status_percent.map(|value| format!(" · {value}%")).unwrap_or_default();

      if english {
        format!("Preparing: {name}{percent}")
      } else {
        format!("Подготовка: {name}{percent}")
      }
    }
    "loading" => crate::tr!("Запуск…", "Launching…").to_string(),
    "offline" => crate::tr!("Нет связи с API", "API is unreachable").to_string(),
    "ready" => match selected_server_name(state) {
      Some(name) if english => format!("Ready to launch · {name}"),
      Some(name) => format!("Готов к запуску · {name}"),
      None => crate::tr!("Готов к запуску", "Ready to launch").to_string(),
    },
    _ => crate::tr!("Не в игре", "Not in game").to_string(),
  }
}

fn tray_account_text(state: &TraySyncPayload) -> String {
  if state.authenticated && !state.nickname.trim().is_empty() {
    return match selected_server_name(state) {
      Some(server) => format!("{} · {server}", state.nickname.trim()),
      None => state.nickname.trim().to_string(),
    };
  }

  crate::tr!("Войти в Biomebay", "Sign in to Biomebay").to_string()
}

fn tray_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
  let state = tray_state();
  let in_game = crate::commands::running_pid().is_some();
  let english = crate::i18n::is_en();

  let status = MenuItem::with_id(app, "status", tray_status_text(&state), false, None::<&str>)?;
  let signed_in = state.authenticated && !state.nickname.trim().is_empty();
  let account = if signed_in {
    MenuItem::with_id(app, "account", tray_account_text(&state), false, None::<&str>)?
  } else {
    MenuItem::with_id(app, "login", tray_account_text(&state), true, None::<&str>)?
  };
  let top_separator = PredefinedMenuItem::separator(app)?;

  let mut server_items: Vec<CheckMenuItem<tauri::Wry>> = Vec::new();

  for server in &state.servers {
    let label = if server.available {
      if english {
        format!("{} · {}/{} online", server.name, server.online, server.max)
      } else {
        format!("{} · {}/{} в игре", server.name, server.online, server.max)
      }
    } else if english {
      format!("{} · Offline", server.name)
    } else {
      format!("{} · Недоступен", server.name)
    };

    let enabled = server.available && !in_game;
    let checked = state.selected_server.as_deref() == Some(server.id.as_str());

    server_items.push(CheckMenuItem::with_id(
      app,
      format!("server-select:{}", server.id),
      label,
      enabled,
      checked,
      None::<&str>,
    )?);
  }

  let servers_menu = if server_items.is_empty() {
    None
  } else {
    let refs: Vec<&dyn IsMenuItem<tauri::Wry>> = server_items
      .iter()
      .map(|item| item as &dyn IsMenuItem<tauri::Wry>)
      .collect();

    Some(Submenu::with_items(
      app,
      crate::tr!("Серверы", "Servers"),
      true,
      &refs,
    )?)
  };

  let open = MenuItem::with_id(app, "open", crate::tr!("Открыть Biomebay", "Open Biomebay"), true, None::<&str>)?;
  let kill = if in_game {
    Some(MenuItem::with_id(app, "kill-game", crate::tr!("Выйти из игры", "Quit game"), true, None::<&str>)?)
  } else {
    None
  };
  let bottom_separator = PredefinedMenuItem::separator(app)?;
  let quit = MenuItem::with_id(app, "quit", crate::tr!("Выход", "Quit"), true, None::<&str>)?;

  let mut items: Vec<&dyn IsMenuItem<tauri::Wry>> = vec![&status, &account, &top_separator];

  if let Some(servers) = servers_menu.as_ref() {
    items.push(servers);
  }

  items.push(&open);

  if let Some(kill) = kill.as_ref() {
    items.push(kill);
  }

  items.push(&bottom_separator);
  items.push(&quit);

  Menu::with_items(app, &items)
}

pub(crate) fn rebuild_tray_menu(app: &tauri::AppHandle) {
  let Ok(menu) = tray_menu(app) else { return };
  let tooltip = format!("Biomebay - {}", tray_status_text(&tray_state()));

  if let Some(tray) = app.tray_by_id("main") {
    let _ = tray.set_menu(Some(menu));
    let _ = tray.set_tooltip(Some(tooltip));
  }
}

#[tauri::command]
fn tray_sync(app: tauri::AppHandle, payload: TraySyncPayload) {
  set_tray_state(payload);
  rebuild_tray_menu(&app);
}

fn build_tray(app: &tauri::AppHandle) -> tauri::Result<()> {
  let menu = tray_menu(app)?;
  let tooltip = format!("Biomebay - {}", tray_status_text(&tray_state()));

  TrayIconBuilder::with_id("main")
    .icon(app.default_window_icon().cloned().ok_or(tauri::Error::AssetNotFound("icon".into()))?)
    .tooltip(tooltip)
    .menu(&menu)
    .show_menu_on_left_click(false)
    .on_menu_event(|app, event| {
      let id = event.id.as_ref();

      if let Some(server_id) = id.strip_prefix("server-select:") {
        let mut state = tray_state();

        if state.servers.iter().any(|server| server.id == server_id && server.available) {
          state.selected_server = Some(server_id.to_string());
          set_tray_state(state);
          let _ = app.emit("tray-select-server", server_id.to_string());
          rebuild_tray_menu(app);
        }

        return;
      }

      match id {
        "open" => show_main(app),
        "login" => {
          let _ = app.emit("tray-login", ());
          show_main(app);
        }
        "kill-game" => {
          if let Err(error) = crate::commands::kill_game(app.clone()) {
            crate::diag::error(format!("tray kill failed: {error}"));
          }

          // Bring the window up so the UI shows "Играть" again.
          show_main(app);
        }
        "quit" => app.exit(0),
        _ => {}
      }
    })
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        show_main(tray.app_handle());
      }
    })
    .build(app)?;

  Ok(())
}

fn show_main(app: &tauri::AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
  }
}

/// Persists the error to disk because `panic = "abort"` and Finder has no console.
fn install_panic_hook() {
  std::panic::set_hook(Box::new(|info| {
    let message = format!("{info}");

    eprintln!("[biomebay] panic: {message}");

    if let Some(base) = directories::BaseDirs::new() {
      let dir = base.data_dir().join("biomebay");
      let _ = std::fs::create_dir_all(&dir);
      let _ = std::fs::write(dir.join("crash.log"), format!("{message}\n"));
    }
  }));
}

pub fn run() {
  install_panic_hook();
  crate::i18n::set_locale(&crate::common::locale_setting());

  let result = tauri::Builder::default()
    // Must be the first plugin: a second launcher focuses the running window
    // instead of fighting over game.pid and content files.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      show_main(app);
    }))
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_updater::Builder::new().build())
    .setup(|app| {
      crate::common::set_version(app.package_info().version.to_string());
      crate::common::migrate_legacy_layout();

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      if let Some(window) = app.get_webview_window("main") {
        let _ = window.center();
      }
      build_tray(app.handle())?;
      update::spawn_startup_check(app.handle().clone());
      Ok(())
    })
    .on_window_event(|window, event| {
      // Closing hides the window; exit happens from the tray menu.
      if let WindowEvent::CloseRequested { api, .. } = event {
        api.prevent_close();
        let _ = window.hide();
      }
    })
    .plugin(prevent_default())
    .invoke_handler(tauri::generate_handler![
      auth::auth_login,
      auth::auth_login_2fa,
      auth::auth_validate,
      auth::auth_logout,
      auth::auth_qr_start,
      auth::auth_qr_poll,
      auth::auth_qr_cancel,
      auth::device_info,
      commands::play_action,
      commands::prefetch,
      commands::prefetch_status,
      commands::cancel_prefetch,
      commands::content_overview,
      commands::disk_usage,
      commands::cleanup_content,
      commands::repair_server,
      commands::rollback_server,
      commands::diagnostics_export,
      commands::account_devices,
      commands::account_sessions,
      commands::account_reauth,
      commands::account_approve_device,
      commands::account_revoke_device,
      commands::account_revoke_session,
      commands::account_revoke_all_sessions,
      commands::profile_get,
      commands::profile_save,
      commands::profile_reset,
      commands::profile_open_folder,
      commands::profile_backup_saves,
      commands::profile_restore_saves,
      commands::packs_get,
      commands::packs_set,
      commands::game_status,
      commands::kill_game,
      commands::cancel_play,
      commands::play_state,
      commands::api_base,
      pack::pack_check,
      pack::pack_update,
      settings::settings_bgimg_get,
      settings::settings_bgimg_set,
      tray_sync,
      settings::settings_game_dir,
      settings::settings_game_dir_set,
      settings::settings_game_dir_open,
      settings::settings_java_get,
      settings::settings_java_set,
      settings::system_memory_mb,
      settings::settings_locale_set,
      update::check_update,
      update::install_update,
      update::restart_launcher,
    ])
    .run(tauri::generate_context!());

  if let Err(error) = result {
    eprintln!("[biomebay] failed to start: {error}");
    std::process::exit(1);
  }
}

fn prevent_default() -> tauri::plugin::TauriPlugin<tauri::Wry> {
  use tauri_plugin_prevent_default::Flags;

  // Release builds block devtools and context menu; all other flags stay enabled.
  let mut allowed = Flags::empty();

  if cfg!(debug_assertions) {
    allowed |= Flags::DEV_TOOLS | Flags::RELOAD;
  }

  tauri_plugin_prevent_default::Builder::new()
    .with_flags(Flags::all().difference(allowed))
    .build()
}
