use std::{env, fs, path::PathBuf};

fn main() {
  // `option_env!` alone does not make cargo rebuild a crate when the value
  // changes, so the overrides are written into OUT_DIR and the crate includes
  // the generated file: a changed value now forces a real recompile.
  println!("cargo:rerun-if-env-changed=FASBERRY_API_BASE");
  println!("cargo:rerun-if-env-changed=FASBERRY_PROXY_HOST");
  println!("cargo:rerun-if-env-changed=FASBERRY_UPDATER_ENABLED");
  println!("cargo:rerun-if-env-changed=FASBERRY_VOLUME_URL");

  let api = env::var("FASBERRY_API_BASE").unwrap_or_default();
  let proxy = env::var("FASBERRY_PROXY_HOST").unwrap_or_default();
  let updater = env::var("FASBERRY_UPDATER_ENABLED").unwrap_or_default();
  let volume = env::var("FASBERRY_VOLUME_URL").unwrap_or_default();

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
