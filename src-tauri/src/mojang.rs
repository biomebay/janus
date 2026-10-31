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
  // Unused: the launcher never verifies the asset index hash, only its objects.
  // pub sha1: Option<String>,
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

/// Mojang `os.name` value for the current platform.
pub fn os_name() -> &'static str {
  if cfg!(target_os = "windows") {
    "windows"
  } else if cfg!(target_os = "macos") {
    "osx"
  } else {
    "linux"
  }
}

/// Mojang `os.arch` value for the current platform.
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

/// Native archive for this OS/arch, if the library ships one.
pub fn native_artifact(library: &Library) -> Option<&Artifact> {
  let key = classifier_key(library)?;
  let resolved = key.replace("${arch}", if os_arch() == "arm64" { "arm64" } else { "32" });

  library
    .downloads
    .classifiers
    .get(&resolved)
    .or_else(|| library.downloads.classifiers.get(key.as_str()))
}

pub fn artifact_path(library: &Library, artifact: &Artifact) -> Option<String> {
  artifact.path.clone().or_else(|| {
    // Fall back to `<group>/<artifact>/<version>/<artifact>-<version>[-classifier].jar`
    let mut parts = library.name.split(':');
    let group = parts.next()?;
    let artifact_name = parts.next()?;
    let version = parts.next()?;
    let classifier = parts.next();

    let file = match classifier {
      Some(c) => format!("{artifact_name}-{version}-{c}.jar"),
      None => format!("{artifact_name}-{version}.jar"),
    };

    Some(format!("{}/{}/{}/{}", group.replace('.', "/"), artifact_name, version, file))
  })
}
