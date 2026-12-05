//! Per-server Minecraft client runtime.
//!
//! The catalog (API) declares which client a backend needs. Everything the
//! launcher installs for that client is keyed by the runtime descriptor, not by
//! the server id: two servers on the same Minecraft version share one runtime,
//! while assets and libraries stay in shared content-addressed caches.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeDescriptor {
  pub minecraft: String,
  #[serde(default = "default_loader")]
  pub loader: String,
  #[serde(default)]
  pub loader_version: Option<String>,
  #[serde(default = "default_java")]
  pub java_major: u32,
}

fn default_loader() -> String {
  "fabric".to_string()
}

fn default_java() -> u32 {
  21
}

/// Minecraft ids, loader names and versions become directory names, so they are
/// restricted to a safe charset. The catalog is remote data and must never be
/// able to escape the runtime directory.
fn valid_token(value: &str, max: usize) -> bool {
  !value.is_empty()
    && value.len() <= max
    && value != "."
    && value != ".."
    && value
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' || c == '+')
}

impl RuntimeDescriptor {
  pub fn normalized(&self) -> Result<Self, String> {
    let minecraft = self.minecraft.trim().to_string();
    let loader = self.loader.trim().to_ascii_lowercase();
    let loader_version = self
      .loader_version
      .as_deref()
      .map(str::trim)
      .filter(|value| !value.is_empty())
      .map(str::to_string);

    if !valid_token(&minecraft, 48) {
      return Err(format!("invalid Minecraft version: {minecraft:?}"));
    }

    if !valid_token(&loader, 32) {
      return Err(format!("invalid loader: {loader:?}"));
    }

    if let Some(version) = &loader_version {
      if !valid_token(version, 64) {
        return Err(format!("invalid loader version: {version:?}"));
      }
    }

    if loader != "vanilla" && loader_version.is_none() {
      return Err(format!("loader version is required for {loader}"));
    }

    if !(8..=99).contains(&self.java_major) {
      return Err(format!("invalid Java major: {}", self.java_major));
    }

    Ok(RuntimeDescriptor { minecraft, loader, loader_version, java_major: self.java_major })
  }

  /// Directory name: `1.20.4-fabric-0.16.14-java21`.
  pub fn key(&self) -> String {
    let loader = match &self.loader_version {
      Some(version) => format!("{}-{version}", self.loader),
      None => self.loader.clone(),
    };

    format!("{}-{loader}-java{}", self.minecraft, self.java_major)
  }

  pub fn is_vanilla(&self) -> bool {
    self.loader == "vanilla"
  }
}

/// Directories of one installed client. `assets` and `libraries` are shared
/// between runtimes; everything else is runtime-local.
#[derive(Debug, Clone)]
pub struct RuntimePaths {
  pub root: PathBuf,
  pub client: PathBuf,
  pub version_json: PathBuf,
  pub loader_json: PathBuf,
  pub meta_json: PathBuf,
  pub natives: PathBuf,
}

impl RuntimePaths {
  pub fn new(game_dir: &Path, descriptor: &RuntimeDescriptor) -> Self {
    let root = game_dir.join("runtimes").join(descriptor.key());

    RuntimePaths {
      client: root.join("client.jar"),
      version_json: root.join("version.json"),
      loader_json: root.join("loader.json"),
      meta_json: root.join("runtime.json"),
      natives: root.join("natives"),
      root,
    }
  }

  pub fn ensure(&self) -> Result<(), String> {
    std::fs::create_dir_all(&self.root).map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&self.natives).map_err(|e| e.to_string())
  }
}

/// Loader profile from its meta endpoint (Fabric/Quilt share this shape).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoaderProfile {
  #[serde(rename = "mainClass")]
  pub main_class: String,
  #[serde(default)]
  pub libraries: Vec<LoaderLibrary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoaderLibrary {
  pub name: String,
  #[serde(default)]
  pub url: Option<String>,
}

/// Mojang `version_manifest_v2.json`: ids point at per-version documents.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VersionIndex {
  pub versions: Vec<VersionIndexEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VersionIndexEntry {
  pub id: String,
  pub url: String,
  #[serde(default)]
  pub sha1: Option<String>,
}

#[cfg(test)]
mod tests {
  use super::{RuntimeDescriptor, RuntimePaths};
  use std::path::Path;

  #[test]
  fn key_combines_version_loader_and_java() {
    let descriptor = RuntimeDescriptor {
      minecraft: "1.20.4".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    };

    assert_eq!(descriptor.key(), "1.20.4-fabric-0.16.14-java21");
    assert_eq!(
      RuntimePaths::new(Path::new("/games"), &descriptor).client,
      Path::new("/games/runtimes/1.20.4-fabric-0.16.14-java21/client.jar")
    );
  }

  #[test]
  fn two_versions_get_separate_runtimes_under_one_root() {
    let modern = RuntimeDescriptor {
      minecraft: "1.20.4".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    };
    let legacy = RuntimeDescriptor {
      minecraft: "1.19.2".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.15.2".to_string()),
      java_major: 17,
    };

    let modern_paths = RuntimePaths::new(Path::new("/games"), &modern);
    let legacy_paths = RuntimePaths::new(Path::new("/games"), &legacy);

    // Both live under runtimes/ but never share a client jar.
    assert_eq!(modern_paths.root.parent(), legacy_paths.root.parent());
    assert_ne!(modern_paths.root, legacy_paths.root);
    assert_ne!(modern_paths.client, legacy_paths.client);
  }

  #[test]
  fn vanilla_does_not_need_a_loader_version() {
    let descriptor = RuntimeDescriptor {
      minecraft: "26.3".to_string(),
      loader: "vanilla".to_string(),
      loader_version: None,
      java_major: 25,
    };

    assert_eq!(descriptor.normalized().unwrap().key(), "26.3-vanilla-java25");
  }

  #[test]
  fn catalog_values_cannot_escape_the_runtime_directory() {
    let traversal = RuntimeDescriptor {
      minecraft: "../../etc".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    };

    assert!(traversal.normalized().is_err());
    let descriptor = RuntimeDescriptor {
      minecraft: "1.20.4".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    };

    assert!(!descriptor.normalized().unwrap().key().contains(".."));
  }

  #[test]
  fn loader_version_is_required_for_a_loader() {
    let missing = RuntimeDescriptor {
      minecraft: "1.19".to_string(),
      loader: "fabric".to_string(),
      loader_version: None,
      java_major: 17,
    };

    assert!(missing.normalized().is_err());
  }
}
