use std::{env, fs, path::PathBuf};

fn main() {
  // `option_env!` alone does not make cargo rebuild a crate when the value
  // changes, so the overrides are written into OUT_DIR and the crate includes
  // the generated file: a changed value now forces a real recompile.
  for key in [
    "FASBERRY_API_BASE",
    "FASBERRY_PROXY_HOST",
    "FASBERRY_UPDATER_ENABLED",
    "FASBERRY_VOLUME_URL",
    "API_BASE",
    "PROXY_HOST",
    "UPDATER_ENABLED",
    "VOLUME_URL",
  ] {
    println!("cargo:rerun-if-env-changed={key}");
  }

  let read = |keys: &[&str]| {
    keys
      .iter()
      .find_map(|key| env::var(key).ok().filter(|value| !value.is_empty()))
      .unwrap_or_default()
  };
  let api = read(&["FASBERRY_API_BASE", "API_BASE"]);
  let proxy = read(&["FASBERRY_PROXY_HOST", "PROXY_HOST"]);
  let updater = read(&["FASBERRY_UPDATER_ENABLED", "UPDATER_ENABLED"]);
  let volume = read(&["FASBERRY_VOLUME_URL", "VOLUME_URL"]);

  let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR is set by cargo")).join("build_env.rs");

  fs::write(
    out,
    format!(
      "/// Build-time overrides; empty strings mean \"prod defaults\".\n\
       pub const API_BASE_OVERRIDE: &str = {api:?};\n\
       pub const PROXY_HOST_OVERRIDE: &str = {proxy:?};\n\
       pub const VOLUME_BASE_OVERRIDE: &str = {volume:?};\n\
       pub const UPDATER_ENABLED: bool = {};\n",
      updater == "1"
    ),
  )
  .expect("write build_env.rs");

  tauri_build::build()
}
