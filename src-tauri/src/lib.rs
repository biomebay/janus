mod auth;
mod commands;
mod common;
mod diag;
mod mojang;
mod pack;
mod retry;
mod settings;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

fn build_tray(app: &tauri::AppHandle) -> tauri::Result<()> {
  let open = MenuItem::with_id(app, "open", "Открыть Fasberry", true, None::<&str>)?;
  let kill = MenuItem::with_id(app, "kill-game", "Выйти из игры", true, None::<&str>)?;
  let quit = MenuItem::with_id(app, "quit", "Выход", true, None::<&str>)?;
  let menu = Menu::with_items(app, &[&open, &kill, &quit])?;

  TrayIconBuilder::new()
    .icon(app.default_window_icon().cloned().ok_or(tauri::Error::AssetNotFound("icon".into()))?)
    .tooltip("Fasberry")
    .menu(&menu)
    .show_menu_on_left_click(false)
    .on_menu_event(|app, event| match event.id.as_ref() {
      "open" => show_main(app),
      "kill-game" => {
        if let Err(error) = crate::commands::kill_game(app.clone()) {
          crate::diag::error(format!("tray kill failed: {error}"));
        }

        // Bring the window up so the user sees the button flip back to "Играть".
        show_main(app);
      }
      "quit" => app.exit(0),
      _ => {}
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

pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      build_tray(app.handle())?;
      Ok(())
    })
    .on_window_event(|window, event| {
      // Closing the window only hides it: the launcher stays in the tray and the
      // game keeps running. Real exit happens from the tray menu.
      if let WindowEvent::CloseRequested { api, .. } = event {
        api.prevent_close();
        let _ = window.hide();
      }
    })
    .plugin(prevent_default())
    .invoke_handler(tauri::generate_handler![
      auth::auth_login,
      auth::auth_validate,
      auth::auth_logout,
      commands::play_action,
      commands::content_overview,
      commands::game_status,
      commands::kill_game,
      commands::cancel_play,
      pack::pack_check,
      pack::pack_update,
      settings::settings_bgimg_get,
      settings::settings_bgimg_set,
      settings::settings_game_dir,
      settings::settings_game_dir_set,
      settings::settings_game_dir_open,
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

fn prevent_default() -> tauri::plugin::TauriPlugin<tauri::Wry> {
  use tauri_plugin_prevent_default::Flags;

  let mut allowed = Flags::DEV_TOOLS | Flags::CONTEXT_MENU;

  if cfg!(debug_assertions) {
    allowed |= Flags::RELOAD;
  }

  tauri_plugin_prevent_default::Builder::new()
    .with_flags(Flags::all().difference(allowed))
    .build()
}
