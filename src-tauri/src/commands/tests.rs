use super::catalog::{
  catalog_default, content_bundle_version, content_file_allowed, content_mods, enforce_client_mod,
  BundleInfo, Catalog, CatalogServer, ContentFile, ContentManifest, PlayTarget,
};
use super::install::build_classpath;
use super::launch::{api_host_from, masked_args, ticket_host, valid_ticket};
use crate::auth::dash_uuid;
use crate::mojang::{Artifact, Downloads, Library, LibraryDownloads, VersionManifest};
use crate::runtime::{RuntimeDescriptor, RuntimePaths};
use std::path::Path;

const TICKET: &str = "cjwwsjerq6ytlkcf36td25zcpdcnyeaqmilxnab5ua25ru3gwzlq";

fn runtime_paths(game_dir: &Path) -> RuntimePaths {
  RuntimePaths::new(
    game_dir,
    &RuntimeDescriptor {
      minecraft: "1.20.4".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    },
  )
}

fn manifest_with(libraries: Vec<Library>) -> VersionManifest {
  VersionManifest {
    id: "1.20.4".to_string(),
    libraries,
    downloads: Downloads {
      client: Artifact { path: None, url: "https://example.invalid/client.jar".to_string(), sha1: None },
    },
    asset_index: crate::mojang::AssetIndexRef {
      id: "12".to_string(),
      url: "https://example.invalid/index.json".to_string(),
      sha1: None,
    },
  }
}

fn library(name: &str, relative: &str) -> Library {
  Library {
    name: name.to_string(),
    downloads: LibraryDownloads {
      artifact: Some(Artifact {
        path: Some(relative.to_string()),
        url: "https://example.invalid/library.jar".to_string(),
        sha1: None,
      }),
      classifiers: Default::default(),
    },
    rules: Vec::new(),
    natives: Default::default(),
  }
}

fn catalog(default_server: Option<&str>, servers: &[&str]) -> Catalog {
  Catalog {
    default_server: default_server.map(str::to_string),
    servers: servers
      .iter()
      .map(|server| {
        (
          (*server).to_string(),
          CatalogServer {
            runtime: None,
            content: None,
            client_mod: None,
            available: true,
            excluded: false,
          },
        )
      })
      .collect(),
  }
}

#[test]
fn catalog_default_falls_back_when_the_flag_is_missing_or_stale() {
  assert_eq!(catalog_default(&catalog(Some("lobby"), &["lobby", "bisquite"])).as_deref(), Some("lobby"));
  assert_eq!(catalog_default(&catalog(Some("gone"), &["lobby", "bisquite"])).as_deref(), Some("lobby"));
  assert_eq!(catalog_default(&catalog(None, &["lobby", "bisquite"])).as_deref(), Some("lobby"));
  assert_eq!(catalog_default(&catalog(None, &[])), None);
}

fn content_file(path: &str, bundle: Option<&str>, minecraft: &[&str]) -> ContentFile {
  ContentFile {
    path: path.to_string(),
    hash: "h".to_string(),
    url: "https://example.invalid/file".to_string(),
    bundle: bundle.map(str::to_string),
    minecraft: minecraft.iter().map(|value| (*value).to_string()).collect(),
  }
}

#[test]
fn content_files_are_filtered_by_client_version() {
  let legacy = content_file("mods/sodium-1.20.4.jar", None, &[]);
  let shared = content_file("mods/biomebay-client-1.4.0.jar", Some("base"), &["1.20.1", "1.20.4"]);
  let old = content_file("content/mods/1.20.1/sodium.jar", Some("base"), &["1.20.1"]);
  let server = content_file("content/mods/1.20.1/bisquite/hud.jar", Some("server:bisquite"), &["1.20.1"]);

  assert!(content_file_allowed(&legacy, Some("bisquite"), "1.20.4"));
  assert!(!content_file_allowed(&legacy, Some("bisquite"), "1.20.1"));
  assert!(content_file_allowed(&shared, Some("bisquite"), "1.20.1"));
  assert!(content_file_allowed(&old, Some("bisquite"), "1.20.1"));
  assert!(!content_file_allowed(&old, Some("bisquite"), "1.20.4"));
  assert!(content_file_allowed(&server, Some("bisquite"), "1.20.1"));
  assert!(!content_file_allowed(&server, Some("lobby"), "1.20.1"));
}

#[test]
fn only_versioned_mods_are_added_explicitly() {
  let manifest = ContentManifest {
    files: vec![
      content_file("mods/sodium-1.20.4.jar", None, &[]),
      content_file("mods/biomebay-client-1.4.0.jar", Some("base"), &["1.20.1", "1.20.4"]),
      content_file("content/mods/1.20.1/fabric-api.jar", Some("base"), &["1.20.1"]),
      content_file("content/mods/1.20.1/bisquite/hud.jar", Some("server:bisquite"), &["1.20.1"]),
      content_file("content/mods/1.20.1/lobby/hud.jar", Some("server:lobby"), &["1.20.1"]),
    ],
    bundles: Default::default(),
    min_client_version: None,
  };

  let mods = content_mods(&manifest, "bisquite", "1.20.1");
  let paths: Vec<&str> = mods.iter().map(|file| file.path.as_str()).collect();

  assert_eq!(
    paths,
    vec![
      "content/mods/1.20.1/fabric-api.jar",
      "content/mods/1.20.1/bisquite/hud.jar",
    ]
  );

  assert!(content_mods(&manifest, "bisquite", "1.20.4").is_empty());
}

#[test]
fn client_mod_gate_requires_a_build_for_the_runtime_version() {
  let game_dir = std::env::temp_dir().join(format!("janus-client-mod-{}", std::process::id()));
  let _ = std::fs::remove_dir_all(&game_dir);
  let server_mods = crate::common::server_game_dir(&game_dir, "lobby").join("mods");
  std::fs::create_dir_all(&server_mods).unwrap();
  std::fs::write(server_mods.join("biomebay-client-1.20.4.jar"), b"jar").unwrap();

  let target = |minecraft: &str| PlayTarget {
    server: "lobby".to_string(),
    runtime: RuntimeDescriptor {
      minecraft: minecraft.to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 21,
    },
    pack: None,
    client_mod: "required".to_string(),
  };

  let manifest = ContentManifest {
    files: vec![ContentFile {
      path: "mods/biomebay-client-1.20.4.jar".to_string(),
      hash: String::new(),
      url: String::new(),
      bundle: Some("base".to_string()),
      minecraft: vec!["1.20.4".to_string()],
    }],
    bundles: Default::default(),
    min_client_version: None,
  };

  assert!(enforce_client_mod(&game_dir, &target("1.20.4"), &manifest).is_ok());

  let error = enforce_client_mod(&game_dir, &target("1.20.1"), &manifest).unwrap_err();
  assert!(error.contains("1.20.1"), "{error}");

  // fabric-api alone must not satisfy `client_mod: required`.
  std::fs::write(server_mods.join("fabric-api-0.92.1.jar"), b"jar").unwrap();
  let only_api = ContentManifest {
    files: vec![ContentFile {
      path: "mods/fabric-api-0.92.1.jar".to_string(),
      hash: String::new(),
      url: String::new(),
      bundle: Some("base".to_string()),
      minecraft: vec!["1.20.4".to_string()],
    }],
    bundles: Default::default(),
    min_client_version: None,
  };
  assert!(enforce_client_mod(&game_dir, &target("1.20.4"), &only_api).is_err());

  let _ = std::fs::remove_dir_all(&game_dir);
}

#[test]
fn bundle_version_prefers_the_server_and_version() {
  let mut manifest = ContentManifest { files: Vec::new(), bundles: Default::default(), min_client_version: None };
  manifest.bundles.insert("base:1.20.1".to_string(), BundleInfo { version: "base-v".to_string(), files: Vec::new(), min_client_version: None });
  manifest.bundles.insert("server:bisquite:1.20.1".to_string(), BundleInfo { version: "bisquite-v".to_string(), files: Vec::new(), min_client_version: None });

  assert_eq!(
    content_bundle_version(&manifest, Some("bisquite"), "1.20.1").as_deref(),
    Some("bisquite-v")
  );
  assert_eq!(
    content_bundle_version(&manifest, Some("lobby"), "1.20.1").as_deref(),
    Some("base-v")
  );
}

#[test]
fn classpath_contains_only_the_runtime_libraries() {
  let game_dir = std::env::temp_dir().join(format!("janus-cp-{}", std::process::id()));
  let _ = std::fs::remove_dir_all(&game_dir);

  let wanted = "net/example/wanted/1.0/wanted-1.0.jar";
  let stray = "net/example/stray/2.0/stray-2.0.jar";

  for relative in [wanted, stray] {
    let path = crate::common::shared_libraries_dir(&game_dir).join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, b"jar").unwrap();
  }

  let paths = runtime_paths(&game_dir);
  paths.ensure().unwrap();
  std::fs::write(&paths.client, b"client").unwrap();

  let manifest = manifest_with(vec![library("net.example:wanted:1.0", wanted)]);
  let classpath = build_classpath(&game_dir, &paths, &manifest, None).unwrap();

  assert!(classpath.contains(wanted));
  assert!(classpath.contains(&*paths.client.to_string_lossy()));
  assert!(!classpath.contains(stray));

  let _ = std::fs::remove_dir_all(&game_dir);
}

#[test]
fn classpath_fails_when_a_library_was_not_installed() {
  let game_dir = std::env::temp_dir().join(format!("janus-cp-missing-{}", std::process::id()));
  let paths = runtime_paths(&game_dir);
  let manifest = manifest_with(vec![library(
    "net.example:missing:1.0",
    "net/example/missing/1.0/missing-1.0.jar",
  )]);

  let error = build_classpath(&game_dir, &paths, &manifest, None).unwrap_err();

  assert!(error.contains("missing-1.0.jar"));
}

#[test]
fn launch_args_hide_the_access_token() {
  let mut command = std::process::Command::new("java");
  command.args(["-Xmx2g", "--accessToken", "deadbeef", "--uuid", "abc", "--clientToken=cafe"]);

  assert_eq!(
    masked_args(&command),
    vec!["-Xmx2g", "--accessToken", "***", "--uuid", "abc", "--clientToken=***"],
  );
}

#[test]
fn host_carries_the_ticket() {
  assert_eq!(
    ticket_host(Some("bisquite"), TICKET),
    format!("bisquite.{TICKET}.play.fasberry.fun")
  );
  assert_eq!(
    ticket_host(None, TICKET),
    format!("{TICKET}.play.fasberry.fun")
  );
}

#[test]
fn api_host_is_parsed_from_the_base_url() {
  let host = |value: &str| api_host_from(value);

  assert_eq!(host("https://api.fasberry.fun").as_deref(), Some("api.fasberry.fun"));
  assert_eq!(
    host("https://api.fasberry.fun/yggdrasil").as_deref(),
    Some("api.fasberry.fun")
  );
  assert_eq!(host("http://127.0.0.1:3000/").as_deref(), Some("127.0.0.1"));
  assert_eq!(host("https://"), None);
}

#[test]
fn yggdrasil_id_gets_dashes() {
  assert_eq!(
    dash_uuid("b2097671e902320db672bced03ad5e9a"),
    "b2097671-e902-320d-b672-bced03ad5e9a"
  );
  assert_eq!(dash_uuid("not-a-uuid"), "not-a-uuid");
}

#[test]
fn ticket_must_be_base32() {
  assert!(valid_ticket(TICKET));
  assert!(!valid_ticket(&TICKET[..51]));
  assert!(!valid_ticket(&format!("{TICKET}a")));
  assert!(!valid_ticket(&TICKET.to_uppercase()));
  assert!(!valid_ticket(&TICKET.replace('c', "1")));
  assert!(!valid_ticket(&TICKET.replace('c', "8")));
  assert!(!valid_ticket(""));
}

#[test]
fn client_mod_min_version_blocks_an_outdated_jar() {
  let game_dir = std::env::temp_dir().join(format!("janus-client-min-{}", std::process::id()));
  let _ = std::fs::remove_dir_all(&game_dir);
  let server_mods = crate::common::server_game_dir(&game_dir, "lobby").join("mods");
  std::fs::create_dir_all(&server_mods).unwrap();
  std::fs::write(server_mods.join("biomebay-client-1.5.0.jar"), b"jar").unwrap();

  let target = PlayTarget {
    server: "lobby".to_string(),
    runtime: RuntimeDescriptor {
      minecraft: "1.20.1".to_string(),
      loader: "fabric".to_string(),
      loader_version: Some("0.16.14".to_string()),
      java_major: 17,
    },
    pack: None,
    client_mod: "required".to_string(),
  };

  let mut manifest = ContentManifest {
    files: vec![ContentFile {
      path: "mods/biomebay-client-1.5.0.jar".to_string(),
      hash: String::new(),
      url: String::new(),
      bundle: Some("base".to_string()),
      minecraft: vec!["1.20.1".to_string()],
    }],
    bundles: Default::default(),
    min_client_version: Some("1.6.0".to_string()),
  };

  let error = enforce_client_mod(&game_dir, &target, &manifest).unwrap_err();
  assert!(error.contains("1.5.0"), "{error}");
  assert!(error.contains("1.6.0"), "{error}");

  manifest.min_client_version = Some("1.5.0".to_string());
  assert!(enforce_client_mod(&game_dir, &target, &manifest).is_ok());

  manifest.min_client_version = None;
  manifest.bundles.insert(
    "server:lobby:1.20.1".to_string(),
    BundleInfo {
      version: "v".to_string(),
      files: Vec::new(),
      min_client_version: Some("1.5.1".to_string()),
    },
  );
  assert!(enforce_client_mod(&game_dir, &target, &manifest).is_err());

  let _ = std::fs::remove_dir_all(&game_dir);
}
