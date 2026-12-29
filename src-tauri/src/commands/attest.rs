//! Loopback signer for client attestation; the Ed25519 key stays in the OS keychain.

use base64::{engine::general_purpose::STANDARD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::launch::ticket_host;

struct Signer {
  stop: Arc<AtomicBool>,
  handle: Option<std::thread::JoinHandle<()>>,
}

static CURRENT: Mutex<Option<Signer>> = Mutex::new(None);
static CURRENT_SESSION: Mutex<Option<String>> = Mutex::new(None);

const MAX_ATTEST_MODS: usize = 512;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ModDigest {
  pub(crate) id: String,
  pub(crate) sha256: String,
}

pub(crate) fn current_session_id() -> String {
  CURRENT_SESSION
    .lock()
    .ok()
    .and_then(|value| value.clone())
    .unwrap_or_default()
}

/// Hashes the mod jars the launcher is about to put on the game path.
pub(crate) fn collect_mod_hashes(mods: &[PathBuf], server_game: &Path) -> Result<Vec<String>, String> {
  let mut files = Vec::new();

  for path in mods {
    if !path.is_file() {
      return Err(format!("attestation mod jar is missing: {}", path.display()));
    }
    files.push(path.clone());
  }

  let mods_dir = server_game.join("mods");
  if mods_dir.is_dir() {
    for entry in walkdir::WalkDir::new(&mods_dir).into_iter().filter_map(Result::ok) {
      if entry.file_type().is_file()
        && entry
          .path()
          .extension()
          .is_some_and(|ext| ext.eq_ignore_ascii_case("jar"))
      {
        files.push(entry.into_path());
      }
    }
  }

  let mut seen = HashSet::new();
  let mut hashes = Vec::new();

  for file in files {
    let key = std::fs::canonicalize(&file).unwrap_or_else(|_| file.clone());
    if !seen.insert(key) {
      continue;
    }

    let mut input = std::fs::File::open(&file).map_err(|error| format!("mod hash {}: {error}", file.display()))?;
    let mut hasher = Sha256::new();
    std::io::copy(&mut input, &mut hasher).map_err(|error| format!("mod hash {}: {error}", file.display()))?;
    hashes.push(hex::encode(hasher.finalize()));
  }

  hashes.sort();
  hashes.dedup();
  Ok(hashes)
}

fn mod_hashes_match(mods: &[ModDigest], expected: &[String]) -> bool {
  let provided: HashSet<&str> = mods.iter().map(|entry| entry.sha256.as_str()).collect();
  let expected: HashSet<&str> = expected.iter().map(String::as_str).collect();

  !provided.is_empty() && provided == expected
}

pub(crate) fn start(
  app: &tauri::AppHandle,
  nickname: &str,
  server: Option<&str>,
  loader: &str,
  expected_mod_hashes: &[String],
) -> Result<(String, String, String), String> {
  stop();

  let mut token_bytes = [0u8; 32];
  OsRng.fill_bytes(&mut token_bytes);
  let token = STANDARD.encode(token_bytes);
  let session_id = uuid::Uuid::new_v4().to_string();

  let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("attest bind: {e}"))?;
  listener
    .set_nonblocking(true)
    .map_err(|e| format!("attest nonblocking: {e}"))?;
  let port = listener.local_addr().map_err(|e| e.to_string())?.port();

  let stop = Arc::new(AtomicBool::new(false));
  let stop_thread = stop.clone();
  let nickname = nickname.to_string();
  let server = server.map(str::to_string);
  let loader = loader.trim().to_ascii_lowercase();
  let token_thread = token.clone();
  let session_thread = session_id.clone();
  let app = app.clone();
  let expected_mod_hashes = expected_mod_hashes.to_vec();

  let handle = std::thread::spawn(move || {
    run(
      app,
      listener,
      token_thread,
      nickname,
      server,
      loader,
      session_thread,
      expected_mod_hashes,
      stop_thread,
    )
  });

  *CURRENT.lock().unwrap() = Some(Signer {
    stop,
    handle: Some(handle),
  });
  *CURRENT_SESSION.lock().unwrap() = Some(session_id.clone());

  Ok((format!("127.0.0.1:{port}"), token, session_id))
}

pub(crate) fn stop() {
  *CURRENT_SESSION.lock().unwrap() = None;

  let Some(mut signer) = CURRENT.lock().unwrap().take() else {
    return;
  };

  signer.stop.store(true, Ordering::SeqCst);

  if let Some(handle) = signer.handle.take() {
    let _ = handle.join();
  }
}

/// Bounds handler threads so stuck/flooded loopback clients cannot exhaust the process.
static ACTIVE: AtomicUsize = AtomicUsize::new(0);
const MAX_CONNECTIONS: usize = 8;

struct ActiveGuard;

impl Drop for ActiveGuard {
  fn drop(&mut self) {
    ACTIVE.fetch_sub(1, Ordering::SeqCst);
  }
}

fn run(
  app: tauri::AppHandle,
  listener: TcpListener,
  token: String,
  nickname: String,
  server: Option<String>,
  loader: String,
  session_id: String,
  expected_mod_hashes: Vec<String>,
  stop: Arc<AtomicBool>,
) {
  while !stop.load(Ordering::SeqCst) {
    match listener.accept() {
      Ok((stream, _)) => {
        if ACTIVE.fetch_add(1, Ordering::SeqCst) >= MAX_CONNECTIONS {
          ACTIVE.fetch_sub(1, Ordering::SeqCst);
          drop(stream);
          continue;
        }

        let token = token.clone();
        let nickname = nickname.clone();
        let server = server.clone();
        let loader = loader.clone();
        let app = app.clone();
        let session_id = session_id.clone();
        let expected_mod_hashes = expected_mod_hashes.clone();

        std::thread::spawn(move || {
          let _guard = ActiveGuard;
          let _ = handle_client(
            stream,
            &app,
            &token,
            &nickname,
            server.as_deref(),
            &loader,
            &session_id,
            &expected_mod_hashes,
          );
        });
      }
      Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
        std::thread::sleep(Duration::from_millis(150));
      }
      Err(_) => break,
    }
  }
}

fn handle_client(
  mut stream: TcpStream,
  app: &tauri::AppHandle,
  token: &str,
  nickname: &str,
  launch_server: Option<&str>,
  loader: &str,
  session_id: &str,
  expected_mod_hashes: &[String],
) -> Result<(), String> {
  stream
    .set_read_timeout(Some(Duration::from_secs(3)))
    .map_err(|e| e.to_string())?;
  stream
    .set_write_timeout(Some(Duration::from_secs(3)))
    .map_err(|e| e.to_string())?;

  let mut reader = BufReader::new(stream.try_clone().map_err(|e| e.to_string())?);
  let mut line = String::new();
  reader.read_line(&mut line).map_err(|e| e.to_string())?;

  let request = serde_json::from_str::<Value>(line.trim()).map_err(|e| e.to_string())?;

  if request.get("token").and_then(Value::as_str) != Some(token) {
    return respond(&mut stream, json!({ "error": "UNAUTHORIZED" }));
  }

  match request.get("type").and_then(Value::as_str) {
    Some("sign") => {
      let nonce = request
        .get("nonce")
        .and_then(Value::as_str)
        .ok_or_else(|| "missing nonce".to_string())?;
      let server = request.get("server").and_then(Value::as_str).unwrap_or("");
      let mods = match normalize_mods(request.get("mods")) {
        Ok(Some(mods)) => mods,
        Ok(None) => {
          return respond(
            &mut stream,
            json!({ "error": "MODS_REQUIRED", "code": "MODS_REQUIRED" }),
          );
        }
        Err(error) => return respond(&mut stream, json!({ "error": error })),
      };

      if !mod_hashes_match(&mods, expected_mod_hashes) {
        return respond(
          &mut stream,
          json!({ "error": "MOD_LIST_MISMATCH", "code": "MOD_LIST_MISMATCH" }),
        );
      }

      let digest = mods_digest(&mods);
      match crate::auth::sign_attestation_v2(nickname, server, nonce, loader, &digest) {
        Ok(signature) => respond(
          &mut stream,
          json!({
            "signature": signature,
            "loader": loader,
            "modsDigest": digest,
          }),
        ),
        Err(error) => respond(&mut stream, json!({ "error": error })),
      }
    }
    Some("ticket") => {
      let requested = request
        .get("server")
        .and_then(Value::as_str)
        .map(|value| value.trim().to_ascii_lowercase())
        .filter(|value| crate::common::valid_server_id(value));
      let server = requested.as_deref().or(launch_server);

      match tauri::async_runtime::block_on(crate::auth::request_join_ticket_coded(server, nickname)) {
        Ok(ticket) => {
          if !super::launch::valid_ticket(&ticket) {
            return respond(&mut stream, json!({ "error": "INVALID_TICKET" }));
          }

          let host = ticket_host(server, &ticket);

          // The launcher writes the initial ticket host into the JVM hosts file.
          // A ticket requested later (autojoin/reconnect) has a different random
          // host, so keep the same file in sync when DNS fallback is active.
          let hosts_path = crate::common::get_game_dir().join("logs").join("hosts");
          if hosts_path.is_file() {
            if let Some(ip) = super::launch::proxy_ipv4() {
              if let Ok(mut file) = std::fs::OpenOptions::new().append(true).open(&hosts_path) {
                let _ = file.write_all(format!("{ip} {host}\n").as_bytes());
              }
            }
          }

          respond(&mut stream, json!({ "host": host }))
        }
        Err(error) => respond(
          &mut stream,
          json!({ "error": error.message, "code": error.code }),
        ),
      }
    }
    Some("panel") => {
      let requested = request.get("server").and_then(Value::as_str);
      let server = requested.or(launch_server);

      match tauri::async_runtime::block_on(crate::auth::launcher_panel(nickname, server)) {
        Ok(panel) => respond(&mut stream, json!({ "panel": panel })),
        Err(error) => respond(&mut stream, json!({ "error": error })),
      }
    }
    Some("profile_apply") => {
      let server = request
        .get("server")
        .and_then(Value::as_str)
        .or(launch_server)
        .unwrap_or("");
      let preset = request.get("preset").and_then(Value::as_str).unwrap_or("");

      match crate::commands::apply_preset_for_signer(server, preset) {
        Ok(_) => respond(&mut stream, json!({ "ok": true, "server": server, "preset": preset })),
        Err(error) => respond(&mut stream, json!({ "error": error })),
      }
    }
    Some("support_bundle") => {
      let server = request.get("server").and_then(Value::as_str).or(launch_server);
      let snapshot = crate::commands::diagnostics::ClientSnapshot {
        session_id: request.get("session").and_then(Value::as_str).unwrap_or("").to_string(),
        client_json: request.get("client").and_then(Value::as_str).unwrap_or("").to_string(),
        log: request.get("log").and_then(Value::as_str).unwrap_or("").to_string(),
      };

      match tauri::async_runtime::block_on(crate::commands::diagnostics::support_bundle(
        server,
        snapshot,
        session_id,
      )) {
        Ok((path, session)) => respond(&mut stream, json!({ "path": path, "session": session })),
        Err(error) => respond(&mut stream, json!({ "error": error })),
      }
    }
    Some("show_launcher") => {
      crate::show_main(app);
      respond(&mut stream, json!({ "ok": true }))
    }
    Some("quit_game") => match crate::commands::kill_game(app.clone()) {
      Ok(()) => respond(&mut stream, json!({ "ok": true })),
      Err(error) => respond(&mut stream, json!({ "error": error })),
    },
    _ => respond(&mut stream, json!({ "error": "UNKNOWN_TYPE" })),
  }
}

fn respond(stream: &mut TcpStream, value: Value) -> Result<(), String> {
  let line = serde_json::to_string(&value).map_err(|e| e.to_string())?;
  stream
    .write_all(format!("{line}\n").as_bytes())
    .map_err(|e| e.to_string())?;
  stream.flush().map_err(|e| e.to_string())
}

/// A missing `mods` field is rejected by the signer so legacy v1 cannot be used.
fn normalize_mods(value: Option<&Value>) -> Result<Option<Vec<ModDigest>>, String> {
  let Some(value) = value else {
    return Ok(None);
  };
  let items = value.as_array().ok_or_else(|| "mods must be an array".to_string())?;

  if items.len() > MAX_ATTEST_MODS {
    return Err(format!("too many mods (max {MAX_ATTEST_MODS})"));
  }

  let mut mods = Vec::with_capacity(items.len());

  for item in items {
    let object = item
      .as_object()
      .ok_or_else(|| "mod entry must be an object".to_string())?;
    let raw_id = object
      .get("id")
      .and_then(Value::as_str)
      .ok_or_else(|| "mod id is missing".to_string())?;
    let raw_hash = object
      .get("sha256")
      .and_then(Value::as_str)
      .ok_or_else(|| "mod sha256 is missing".to_string())?;
    let id = raw_id.trim().to_ascii_lowercase();
    let sha256 = raw_hash.trim().to_ascii_lowercase();

    if id.is_empty()
      || id.len() > 128
      || !id
        .chars()
        .all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || matches!(ch, '_' | '-' | '.'))
    {
      return Err("invalid mod id".to_string());
    }

    if sha256.len() != 64 || !sha256.chars().all(|ch| ch.is_ascii_hexdigit()) {
      return Err(format!("invalid mod sha256 for {id}"));
    }

    mods.push(ModDigest { id, sha256 });
  }

  mods.sort_by(|left, right| {
    left
      .id
      .cmp(&right.id)
      .then_with(|| left.sha256.cmp(&right.sha256))
  });

  Ok(Some(mods))
}

/// Digest of the canonical sorted `id:sha256\n` list; the gate recomputes it.
fn mods_digest(mods: &[ModDigest]) -> String {
  let mut hasher = Sha256::new();

  for item in mods {
    hasher.update(item.id.as_bytes());
    hasher.update(b":");
    hasher.update(item.sha256.as_bytes());
    hasher.update(b"\n");
  }

  hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
  use super::{collect_mod_hashes, mod_hashes_match, mods_digest, normalize_mods, ModDigest};
  use serde_json::json;

  #[test]
  fn mods_are_normalized_sorted_and_hashed() {
    let upper_a = "A".repeat(64);
    let upper_b = "B".repeat(64);
    let value = json!([
      { "id": "Biomebay-Client", "sha256": upper_a },
      { "id": "fabric-api", "sha256": upper_b }
    ]);
    let mods = normalize_mods(Some(&value)).unwrap().unwrap();

    assert_eq!(mods[0].id, "biomebay-client");
    assert_eq!(mods[0].sha256, "a".repeat(64));
    assert_eq!(mods[1].id, "fabric-api");
    assert_eq!(
      mods_digest(&mods),
      mods_digest(&[
        ModDigest { id: "biomebay-client".into(), sha256: "a".repeat(64) },
        ModDigest { id: "fabric-api".into(), sha256: "b".repeat(64) },
      ])
    );
  }

  #[test]
  fn missing_and_invalid_mods_are_rejected() {
    assert!(normalize_mods(None).unwrap().is_none());
    assert!(normalize_mods(Some(&json!([{ "id": "x", "sha256": "nope" }]))).is_err());
    assert!(normalize_mods(Some(&json!({ "id": "x" }))).is_err());
  }

  #[test]
  fn mod_hashes_must_match_the_launched_jar_set() {
    let expected = vec!["a".repeat(64), "b".repeat(64)];
    let full = json!([
      { "id": "one", "sha256": "a".repeat(64) },
      { "id": "two", "sha256": "b".repeat(64) }
    ]);
    let full = normalize_mods(Some(&full)).unwrap().unwrap();
    assert!(mod_hashes_match(&full, &expected));

    let subset = normalize_mods(Some(&json!([{ "id": "one", "sha256": "a".repeat(64) }])))
      .unwrap()
      .unwrap();
    assert!(!mod_hashes_match(&subset, &expected));

    let extra = normalize_mods(Some(&json!([
      { "id": "one", "sha256": "a".repeat(64) },
      { "id": "two", "sha256": "b".repeat(64) },
      { "id": "three", "sha256": "c".repeat(64) }
    ])))
    .unwrap()
    .unwrap();
    assert!(!mod_hashes_match(&extra, &expected));
  }

  #[test]
  fn collects_hashes_from_explicit_and_mods_directory_jars() {
    let root = std::env::temp_dir().join(format!("janus-attest-hashes-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let mods_dir = root.join("mods");
    std::fs::create_dir_all(&mods_dir).unwrap();
    let explicit = root.join("content/mods/one.jar");
    std::fs::create_dir_all(explicit.parent().unwrap()).unwrap();
    std::fs::write(&explicit, b"one").unwrap();
    std::fs::write(mods_dir.join("two.jar"), b"two").unwrap();
    std::fs::write(mods_dir.join("readme.txt"), b"ignore").unwrap();

    let hashes = collect_mod_hashes(&[explicit.clone()], &root).unwrap();
    assert_eq!(hashes.len(), 2);

    let cache_hashes = collect_mod_hashes(&[explicit], &root).unwrap();
    assert_eq!(hashes, cache_hashes);

    let _ = std::fs::remove_dir_all(&root);
  }

  #[test]
  fn empty_mod_list_has_sha256_empty_digest() {
    assert_eq!(
      mods_digest(&[]),
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
  }
}
