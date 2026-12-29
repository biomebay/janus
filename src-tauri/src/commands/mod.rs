//! Tauri command surface re-exported for `lib.rs` handler registration.

mod account;
mod attest;
mod catalog;
mod diagnostics;
mod disk;
mod install;
mod launch;
mod prefetch;
mod profile;

#[cfg(test)]
mod tests;

pub use account::{
  __cmd__account_approve_device, __cmd__account_devices, __cmd__account_reauth,
  __cmd__account_revoke_all_sessions, __cmd__account_revoke_device,
  __cmd__account_revoke_session, __cmd__account_sessions, account_approve_device, account_devices,
  account_reauth, account_revoke_all_sessions, account_revoke_device, account_revoke_session,
  account_sessions,
};
pub use catalog::{
  __cmd__repair_server, __cmd__rollback_server, repair_server, rollback_server,
};
pub use diagnostics::{__cmd__diagnostics_export, diagnostics_export};
pub use disk::{
  __cmd__cleanup_content, __cmd__content_overview, __cmd__disk_usage, cleanup_content,
  content_overview, disk_usage,
};
pub use launch::{
  __cmd__cancel_play, __cmd__game_status, __cmd__kill_game, __cmd__play_action, __cmd__play_state,
  cancel_play, game_status, kill_game, play_action, play_state,
};
pub use prefetch::{
  __cmd__cancel_prefetch, __cmd__prefetch, __cmd__prefetch_status, cancel_prefetch, prefetch,
  prefetch_status,
};
pub use profile::{
  __cmd__packs_get, __cmd__packs_set, __cmd__profile_backup_saves, __cmd__profile_get,
  __cmd__profile_open_folder, __cmd__profile_reset, __cmd__profile_restore_saves,
  __cmd__profile_save, packs_get, packs_set, profile_backup_saves, profile_get,
  profile_open_folder, profile_reset, profile_restore_saves, profile_save,
};
pub(crate) use launch::{running_pid, valid_server_id};
pub(crate) use profile::{apply_preset_for_signer, panel_profile};

#[tauri::command]
pub fn api_base() -> &'static str {
  crate::common::api_base()
}
