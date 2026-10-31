//! Tiny message catalog for the strings Rust hands to the UI.
//!
//! The frontend (paraglide) is the source of truth for the active locale: it
//! calls `settings_locale_set` on start and stores the value in config.json.
use std::sync::atomic::{AtomicBool, Ordering};

static EN: AtomicBool = AtomicBool::new(false);

pub fn set_locale(code: &str) {
  EN.store(code.to_ascii_lowercase().starts_with("en"), Ordering::Relaxed);
}

pub fn is_en() -> bool {
  EN.load(Ordering::Relaxed)
}

/// Picks the message for the active locale.
pub fn pick(ru: &'static str, en: &'static str) -> &'static str {
  if is_en() { en } else { ru }
}

#[macro_export]
macro_rules! tr {
  ($ru:literal, $en:literal $(,)?) => {
    $crate::i18n::pick($ru, $en)
  };
}
