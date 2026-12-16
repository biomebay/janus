//! Loopback signer for client attestation; the Ed25519 key stays in the OS keychain.

use base64::{engine::general_purpose::STANDARD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::launch::ticket_host;

struct Signer {
  stop: Arc<AtomicBool>,
  handle: Option<std::thread::JoinHandle<()>>,
}

static CURRENT: Mutex<Option<Signer>> = Mutex::new(None);

pub(crate) fn start(
  app: &tauri::AppHandle,
  nickname: &str,
  server: Option<&str>,
) -> Result<(String, String), String> {
  stop();

  let mut token_bytes = [0u8; 32];
  OsRng.fill_bytes(&mut token_bytes);
  let token = STANDARD.encode(token_bytes);

  let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("attest bind: {e}"))?;
  listener
    .set_nonblocking(true)
    .map_err(|e| format!("attest nonblocking: {e}"))?;
  let port = listener.local_addr().map_err(|e| e.to_string())?.port();

  let stop = Arc::new(AtomicBool::new(false));
  let stop_thread = stop.clone();
  let nickname = nickname.to_string();
  let server = server.map(str::to_string);
  let token_thread = token.clone();
  let app = app.clone();

  let handle =
    std::thread::spawn(move || run(app, listener, token_thread, nickname, server, stop_thread));

  *CURRENT.lock().unwrap() = Some(Signer {
    stop,
    handle: Some(handle),
  });

  Ok((format!("127.0.0.1:{port}"), token))
}

pub(crate) fn stop() {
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
        let app = app.clone();

        std::thread::spawn(move || {
          let _guard = ActiveGuard;
          let _ = handle_client(stream, &app, &token, &nickname, server.as_deref());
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

      match crate::auth::sign_attestation(nickname, server, nonce) {
        Ok(signature) => respond(&mut stream, json!({ "signature": signature })),
        Err(error) => respond(&mut stream, json!({ "error": error })),
      }
    }
    Some("ticket") => {
      let requested = request.get("server").and_then(Value::as_str);
      let server = requested.or(launch_server);

      match tauri::async_runtime::block_on(crate::auth::request_join_ticket_coded(server, nickname)) {
        Ok(ticket) => respond(&mut stream, json!({ "host": ticket_host(server, &ticket) })),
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
