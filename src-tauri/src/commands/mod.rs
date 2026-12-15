//! Tauri command surface re-exported for `lib.rs` handler registration.

mod attest;
mod catalog;
mod disk;
mod install;
mod launch;
mod prefetch;

#[cfg(test)]
mod tests;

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
pub(crate) use launch::{running_pid, valid_server_id};

#[tauri::command]
pub fn api_base() -> &'static str {
  crate::common::api_base()
}
