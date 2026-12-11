mod auth;
mod commands;
mod common;
mod diag;
mod i18n;
mod java;
mod mojang;
mod pack;
mod retry;
mod runtime;
mod settings;
mod update;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

fn tray_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
  let open = MenuItem::with_id(app, "open", crate::tr!("Открыть Biomebay", "Open Biomebay"), true, None::<&str>)?;
  let kill = MenuItem::with_id(app, "kill-game", crate::tr!("Выйти из игры", "Quit game"), true, None::<&str>)?;
  let quit = MenuItem::with_id(app, "quit", crate::tr!("Выход", "Quit"), true, None::<&str>)?;

  Menu::with_items(app, &[&open, &kill, &quit])
}

/// Rebuild the tray menu after a locale switch; the menu is built once at
/// startup and keeps the old language otherwise.
pub(crate) fn rebuild_tray_menu(app: &tauri::AppHandle) {
  let Ok(menu) = tray_menu(app) else { return };

  if let Some(tray) = app.tray_by_id("main") {
    let _ = tray.set_menu(Some(menu));
  }
}

fn build_tray(app: &tauri::AppHandle) -> tauri::Result<()> {
  let menu = tray_menu(app)?;

  TrayIconBuilder::with_id("main")
    .icon(app.default_window_icon().cloned().ok_or(tauri::Error::AssetNotFound("icon".into()))?)
    .tooltip("Biomebay")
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

/// Panics abort the process (`panic = "abort"`), and a bundle launched from
/// Finder has nowhere to print, so keep the message on disk as well.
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

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      build_tray(app.handle())?;
      update::spawn_startup_check(app.handle().clone());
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
      auth::auth_login_2fa,
      auth::auth_validate,
      auth::auth_logout,
      auth::device_info,
      commands::play_action,
      commands::prefetch,
      commands::prefetch_status,
      commands::cancel_prefetch,
      commands::content_overview,
      commands::disk_usage,
      commands::cleanup_content,
      commands::game_status,
      commands::kill_game,
      commands::cancel_play,
      commands::play_state,
      commands::api_base,
      pack::pack_check,
      pack::pack_update,
      settings::settings_bgimg_get,
      settings::settings_bgimg_set,
      settings::settings_game_dir,
      settings::settings_game_dir_set,
      settings::settings_game_dir_open,
      settings::settings_java_get,
      settings::settings_java_set,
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

  // These flags stay *enabled*; everything else is blocked. Release builds have
  // no devtools and no context menu: the inspector could call any command.
  let mut allowed = Flags::empty();

  if cfg!(debug_assertions) {
    allowed |= Flags::DEV_TOOLS | Flags::RELOAD;
  }

  tauri_plugin_prevent_default::Builder::new()
    .with_flags(Flags::all().difference(allowed))
    .build()
}
