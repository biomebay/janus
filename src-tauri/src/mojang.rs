use serde::Deserialize;
use std::collections::HashMap;

#[derive(Debug, Deserialize, Clone)]
pub struct VersionManifest {
  pub id: String,
  pub libraries: Vec<Library>,
  pub downloads: Downloads,
  #[serde(rename = "assetIndex")]
  pub asset_index: AssetIndexRef,
}

#[derive(Debug, Deserialize, Clone)]
pub struct Downloads {
  pub client: Artifact,
}

#[derive(Debug, Deserialize, Clone)]
pub struct AssetIndexRef {
  pub id: String,
  pub url: String,
  #[serde(default)]
  pub sha1: Option<String>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct Artifact {
  #[serde(default)]
  pub path: Option<String>,
  pub url: String,
  #[serde(default)]
  pub sha1: Option<String>,
}

#[derive(Debug, Deserialize, Clone, Default)]
pub struct LibraryDownloads {
  #[serde(default)]
  pub artifact: Option<Artifact>,
  #[serde(default)]
  pub classifiers: HashMap<String, Artifact>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct Library {
  pub name: String,
  pub downloads: LibraryDownloads,
  #[serde(default)]
  pub rules: Vec<Rule>,
  #[serde(default)]
  pub natives: HashMap<String, String>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct Rule {
  pub action: String,
  #[serde(default)]
  pub os: Option<OsRule>,
}

#[derive(Debug, Deserialize, Clone, Default)]
pub struct OsRule {
  #[serde(default)]
  pub name: Option<String>,
  #[serde(default)]
  pub arch: Option<String>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct AssetIndexFile {
  pub objects: HashMap<String, AssetObject>,
}

#[derive(Debug, Deserialize, Clone)]
pub struct AssetObject {
  pub hash: String,
}

pub fn os_name() -> &'static str {
  if cfg!(target_os = "windows") {
    "windows"
  } else if cfg!(target_os = "macos") {
    "osx"
  } else {
    "linux"
  }
}

pub fn os_arch() -> &'static str {
  match std::env::consts::ARCH {
    "aarch64" => "arm64",
    "x86_64" => "x86_64",
    other => other,
  }
}

fn rule_matches(rule: &Rule) -> bool {
  let Some(os) = &rule.os else {
    return true;
  };

  if let Some(name) = &os.name {
    if name != os_name() {
      return false;
    }
  }

  if let Some(arch) = &os.arch {
    if arch != os_arch() {
      return false;
    }
  }

  true
}

pub fn library_allowed(library: &Library) -> bool {
  if library.rules.is_empty() {
    return true;
  }

  let mut allowed = false;

  for rule in &library.rules {
    if rule_matches(rule) {
      allowed = rule.action == "allow";
    }
  }

  allowed
}

fn classifier_key(library: &Library) -> Option<&String> {
  library.natives.get(os_name())
}

pub fn native_artifact(library: &Library) -> Option<&Artifact> {
  let key = classifier_key(library)?;
  let resolved = key.replace("${arch}", if os_arch() == "arm64" { "arm64" } else { "32" });

  library
    .downloads
    .classifiers
    .get(&resolved)
    .or_else(|| library.downloads.classifiers.get(key.as_str()))
}

fn valid_coordinate_part(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 128
    && !value.contains("..")
    && value
      .chars()
      .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-' | '+'))
}

fn safe_artifact_path(path: String) -> Option<String> {
  crate::common::safe_content_path(&path).then_some(path)
}

pub fn artifact_path(library: &Library, artifact: &Artifact) -> Option<String> {
  if let Some(path) = &artifact.path {
    return safe_artifact_path(path.clone());
  }

  // Fall back to `<group>/<artifact>/<version>/<artifact>-<version>[-classifier].jar`.
  let mut parts = library.name.split(':');
  let group = parts.next()?;
  let artifact_name = parts.next()?;
  let version = parts.next()?;
  let classifier = parts.next();

  if parts.next().is_some()
    || !group.split('.').all(valid_coordinate_part)
    || !valid_coordinate_part(artifact_name)
    || !valid_coordinate_part(version)
    || classifier.is_some_and(|value| !valid_coordinate_part(value))
  {
    return None;
  }

  let file = match classifier {
    Some(classifier) => format!("{artifact_name}-{version}-{classifier}.jar"),
    None => format!("{artifact_name}-{version}.jar"),
  };
  let relative = format!("{}/{}/{}/{}", group.replace('.', "/"), artifact_name, version, file);

  safe_artifact_path(relative)
}

#[cfg(test)]
mod tests {
  use super::{artifact_path, Artifact, Library, LibraryDownloads};
  use std::collections::HashMap;

  fn make_library(name: &str) -> Library {
    Library {
      name: name.to_string(),
      downloads: LibraryDownloads::default(),
      rules: Vec::new(),
      natives: HashMap::new(),
    }
  }

  fn artifact(path: Option<&str>) -> Artifact {
    Artifact {
      path: path.map(str::to_string),
      url: "https://example.invalid/library.jar".to_string(),
      sha1: None,
    }
  }

  #[test]
  fn artifact_paths_cannot_escape_the_library_cache() {
    let library = make_library("org.example:lib:1.0");
    assert_eq!(
      artifact_path(&library, &artifact(Some("org/example/lib/1.0/lib-1.0.jar"))).as_deref(),
      Some("org/example/lib/1.0/lib-1.0.jar")
    );
    assert_eq!(
      artifact_path(&library, &artifact(None)).as_deref(),
      Some("org/example/lib/1.0/lib-1.0.jar")
    );
    assert!(artifact_path(&library, &artifact(Some("../outside.jar"))).is_none());
    assert!(artifact_path(&library, &artifact(Some("/outside.jar"))).is_none());

    let traversal = make_library("../outside:lib:1.0");
    assert!(artifact_path(&traversal, &artifact(None)).is_none());
  }
}
