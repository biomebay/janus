use base64::{engine::general_purpose::STANDARD, Engine as _};
use ed25519_dalek::{Signer, SigningKey};
use keyring::Entry;
use rand::{rngs::OsRng, RngCore};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

const KEYRING_SERVICE: &str = "janus";
const KEYRING_ACCOUNT: &str = "session-token";
const DEVICE_KEY_ACCOUNT: &str = "device-key";

fn entry() -> Result<Entry, String> {
  Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).map_err(|e| format!("keyring: {e}"))
}

pub fn save_token(token: &str) -> Result<(), String> {
  entry()?.set_password(token).map_err(|e| format!("keyring save: {e}"))
}

pub fn load_token() -> Option<String> {
  entry().ok()?.get_password().ok()
}

pub fn delete_token() -> Result<(), String> {
  match entry()?.delete_credential() {
    Ok(()) => Ok(()),
    Err(keyring::Error::NoEntry) => Ok(()),
    Err(e) => Err(format!("keyring delete: {e}")),
  }
}

/// API origin: the build-time value (`--api`, staging) with an optional runtime
/// override for debugging. `common::api_base` stays the single source of truth.
pub fn api_base() -> String {
  std::env::var("API_URL").unwrap_or_else(|_| crate::common::api_base().to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSession {
  pub nickname: String,
  pub expires_at: String,
  /// Player head from the skins pipeline; empty when the skin history is cold.
  #[serde(default)]
  pub avatar: String,
  #[serde(default)]
  pub debug: Option<bool>,
  #[serde(default)]
  pub device_status: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
  pub device_id: String,
  pub name: String,
  pub status: String,
}

#[derive(Deserialize)]
struct DeviceEnrollPayload {
  status: String,
}

#[derive(Deserialize)]
struct ApiEnvelope<T> {
  data: T,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum LoginOutcome {
  #[serde(rename = "session")]
  Session {
    nickname: String,
    #[serde(rename = "expiresAt")]
    expires_at: String,
    avatar: String,
    debug: Option<bool>,
    device_status: Option<String>,
  },
  #[serde(rename = "requires_2fa")]
  Requires2fa { challenge: String },
}

#[derive(Deserialize, Serialize)]
struct LoginPayload {
  nickname: String,
  token: String,
  #[serde(default)]
  avatar: Option<String>,
  expires_at: String,
  #[serde(default)]
  debug: Option<bool>,
}

#[derive(Deserialize)]
struct TicketPayload {
  ticket: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSession {
  pub access_token: String,
  /// Yggdrasil sends an undashed id; the game wants the canonical dashed form.
  pub uuid: String,
}

#[derive(Deserialize)]
struct GameAuthResponse {
  #[serde(rename = "accessToken")]
  access_token: String,
  #[serde(rename = "selectedProfile")]
  selected_profile: GameProfile,
}

#[derive(Deserialize)]
struct GameProfile {
  id: String,
}

#[derive(Deserialize, Serialize)]
struct ValidatePayload {
  nickname: String,
  #[serde(default)]
  avatar: Option<String>,
  expires_at: Option<String>,
  #[serde(default)]
  debug: Option<bool>,
}

fn http() -> Result<reqwest::Client, String> {
  reqwest::Client::builder()
    .user_agent("janus/0.1.0")
    .timeout(std::time::Duration::from_secs(15))
    .build()
    .map_err(|e| e.to_string())
}

fn device_entry() -> Result<Entry, String> {
  Entry::new(KEYRING_SERVICE, DEVICE_KEY_ACCOUNT).map_err(|e| format!("keyring: {e}"))
}

fn load_device_key() -> Option<String> {
  device_entry().ok()?.get_password().ok()
}

fn save_device_key(seed: &str) -> Result<(), String> {
  device_entry()?
    .set_password(seed)
    .map_err(|e| format!("keyring device save: {e}"))
}

fn device_path() -> PathBuf {
  crate::common::launcher_dir().join("device.json")
}

fn read_device_info() -> Option<DeviceInfo> {
  let raw = std::fs::read_to_string(device_path()).ok()?;

  serde_json::from_str(&raw).ok()
}

fn write_device_info(info: &DeviceInfo) -> Result<(), String> {
  let path = device_path();

  if let Some(dir) = path.parent() {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  }

  let raw = serde_json::to_vec_pretty(info).map_err(|e| e.to_string())?;
  std::fs::write(&path, raw).map_err(|e| e.to_string())
}

fn device_name() -> String {
  std::env::var("COMPUTERNAME")
    .or_else(|_| std::env::var("HOSTNAME"))
    .unwrap_or_else(|_| "Windows".to_string())
}

fn device_public_key(public: &[u8; 32]) -> String {
  // SubjectPublicKeyInfo prefix for Ed25519, followed by the raw 32-byte key.
  let mut der = vec![
    0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
  ];
  der.extend_from_slice(public);

  STANDARD.encode(der)
}

fn signing_key(seed: &str) -> Result<SigningKey, String> {
  let bytes = STANDARD.decode(seed).map_err(|e| format!("device key decode: {e}"))?;
  let seed: [u8; 32] = bytes
    .try_into()
    .map_err(|_| "device key has the wrong length".to_string())?;

  Ok(SigningKey::from_bytes(&seed))
}

/// Generates and enrolls the launcher device if needed. Failure never blocks a
/// login: the server can still accept an older ticket until enforcement is on.
pub async fn ensure_device(token: &str) -> Result<DeviceInfo, String> {
  let seed = match load_device_key() {
    Some(seed) => seed,
    None => {
      let key = SigningKey::generate(&mut OsRng);
      let seed = STANDARD.encode(key.to_bytes());
      save_device_key(&seed)?;
      seed
    }
  };

  let key = signing_key(&seed)?;
  let mut info = read_device_info().unwrap_or_else(|| DeviceInfo {
    device_id: Uuid::new_v4().to_string(),
    name: device_name(),
    status: "pending".to_string(),
  });
  write_device_info(&info)?;

  let (mut status, mut body) = post_enroll(token, &info, &key).await?;

  // A wiped keychain or a revoked device leaves device.json pointing at a
  // device the API will not accept. Rotate the id and enroll again instead of
  // bricking the launcher: the replacement waits for approval in the panel.
  if status == 409 && (body.contains("DEVICE_KEY_MISMATCH") || body.contains("DEVICE_REVOKED")) {
    crate::diag::info("device: rotating the local id after a key or status mismatch");
    info.device_id = Uuid::new_v4().to_string();
    info.status = "pending".to_string();
    write_device_info(&info)?;
    (status, body) = post_enroll(token, &info, &key).await?;
  }

  if status != 200 {
    return Err(format!("device enroll failed: {status} {body}"));
  }

  let payload = serde_json::from_str::<ApiEnvelope<DeviceEnrollPayload>>(&body)
    .map_err(|e| format!("device enroll payload: {e}"))?;

  info.status = payload.data.status;
  write_device_info(&info)?;

  Ok(info)
}

fn device_platform() -> &'static str {
  match std::env::consts::OS {
    "macos" => "darwin",
    other => other,
  }
}

/// Posts one enrollment and returns the status and the raw body, so the caller
/// can react to a key mismatch instead of failing the whole login.
async fn post_enroll(
  token: &str,
  info: &DeviceInfo,
  key: &SigningKey,
) -> Result<(u16, String), String> {
  let response = http()?
    .post(format!("{}/auth/devices/enroll", api_base()))
    .bearer_auth(token)
    .json(&serde_json::json!({
      "deviceId": info.device_id,
      "publicKey": device_public_key(&key.verifying_key().to_bytes()),
      "name": info.name,
      "platform": device_platform(),
      "launcherVersion": crate::common::version(),
    }))
    .send()
    .await
    .map_err(|e| format!("device enroll network: {e}"))?;

  let status = response.status().as_u16();
  let body = response.text().await.unwrap_or_default();

  Ok((status, body))
}

/// Signs a Velocity login challenge. The private key stays in this process; the
/// game process only receives the signature through the local signer.
pub(crate) fn sign_attestation(nickname: &str, server: &str, nonce: &str) -> Result<String, String> {
  let seed = load_device_key().ok_or_else(|| "device key is missing".to_string())?;
  let info = read_device_info().ok_or_else(|| "device metadata is missing".to_string())?;
  let key = signing_key(&seed)?;
  let canonical = format!(
    "biomebay-attest-v1|{}|{}|{}|{}",
    nonce,
    nickname.to_lowercase(),
    server.to_lowercase(),
    info.device_id
  );

  Ok(STANDARD.encode(key.sign(canonical.as_bytes()).to_bytes()))
}

#[tauri::command]
pub fn device_info() -> Option<DeviceInfo> {
  read_device_info()
}

#[tauri::command]
pub async fn auth_login(nickname: String, password: String) -> Result<LoginOutcome, String> {
  let response = http()?
    .post(format!("{}/auth/client/login", api_base()))
    .json(&serde_json::json!({ "nickname": nickname, "password": password }))
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("login network error: {e}"));
      "NETWORK".to_string()
    })?;

  if !response.status().is_success() {
    return Err(match response.status().as_u16() {
      400 => "PASSWORD_OR_LOGIN_INCORRECT".to_string(),
      429 => "TOO_MANY_REQUESTS".to_string(),
      status => format!("login failed: {status}"),
    });
  }

  let value = response
    .json::<ApiEnvelope<serde_json::Value>>()
    .await
    .map_err(|e| format!("login payload: {e}"))?
    .data;

  if value.get("requires_2fa").and_then(|flag| flag.as_bool()).unwrap_or(false) {
    let challenge = value
      .get("challenge")
      .and_then(|challenge| challenge.as_str())
      .ok_or_else(|| "login payload: missing challenge".to_string())?
      .to_string();

    return Ok(LoginOutcome::Requires2fa { challenge });
  }

  let payload = serde_json::from_value::<LoginPayload>(value)
    .map_err(|e| format!("login payload: {e}"))?;

  save_token(&payload.token)?;
  let device_status = match ensure_device(&payload.token).await {
    Ok(info) => Some(info.status),
    Err(error) => {
      crate::diag::info(format!("device enroll after login failed: {error}"));
      None
    }
  };

  Ok(LoginOutcome::Session {
    nickname: payload.nickname,
    expires_at: payload.expires_at,
    avatar: payload.avatar.unwrap_or_default(),
    debug: payload.debug,
    device_status,
  })
}

#[tauri::command]
pub async fn auth_login_2fa(challenge: String, code: String) -> Result<AuthSession, String> {
  let response = http()?
    .post(format!("{}/auth/client/login/2fa", api_base()))
    .json(&serde_json::json!({ "challenge": challenge, "code": code }))
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("2fa login network error: {e}"));
      "NETWORK".to_string()
    })?;

  if !response.status().is_success() {
    return Err(match response.status().as_u16() {
      400 => "TWO_FACTOR_INVALID".to_string(),
      429 => "TOO_MANY_REQUESTS".to_string(),
      status => format!("login failed: {status}"),
    });
  }

  let payload = response
    .json::<ApiEnvelope<LoginPayload>>()
    .await
    .map_err(|e| format!("login payload: {e}"))?
    .data;

  save_token(&payload.token)?;
  let device_status = ensure_device(&payload.token).await
    .ok()
    .map(|info| info.status);

  Ok(AuthSession {
    nickname: payload.nickname,
    expires_at: payload.expires_at,
    avatar: payload.avatar.unwrap_or_default(),
    debug: payload.debug,
    device_status,
  })
}

#[tauri::command]
pub async fn auth_validate() -> Result<Option<AuthSession>, String> {
  let Some(token) = load_token() else {
    return Ok(None);
  };

  let response = http()?
    .get(format!("{}/auth/client/validate", api_base()))
    .bearer_auth(&token)
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("validate network error: {e}"));
      "NETWORK".to_string()
    })?;

  if response.status().as_u16() == 401 {
    let _ = delete_token();
    return Ok(None);
  }

  if !response.status().is_success() {
    return Err(format!("validate failed: {}", response.status()));
  }

  let payload = response
    .json::<ApiEnvelope<ValidatePayload>>()
    .await
    .map_err(|e| format!("validate payload: {e}"))?
    .data;

  let device_status = ensure_device(&token).await
    .ok()
    .map(|info| info.status);

  Ok(Some(AuthSession {
    nickname: payload.nickname,
    expires_at: payload.expires_at.unwrap_or_default(),
    avatar: payload.avatar.unwrap_or_default(),
    debug: payload.debug,
    device_status,
  }))
}

/// One-shot join ticket for the Velocity gate, bound to the account and the
/// chosen backend. It only lives in memory, the hosts file and the handshake.
pub async fn request_join_ticket(server: Option<&str>, nickname: &str) -> Result<String, String> {
  let Some(token) = load_token() else {
    return Err(crate::tr!("Сначала войдите в лаунчер", "Sign in to the launcher first").to_string());
  };

  let mut body = serde_json::json!({ "server": server });

  if let Some(info) = read_device_info() {
    if info.status == "active" {
      if let Some(seed) = load_device_key() {
        if let Ok(key) = signing_key(&seed) {
          let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as i64;
          let mut nonce_bytes = [0u8; 16];
          OsRng.fill_bytes(&mut nonce_bytes);
          let nonce = STANDARD.encode(nonce_bytes);
          let canonical = format!(
            "ticket-request|{}|{}|{}|{}",
            nickname.to_lowercase(),
            info.device_id,
            timestamp,
            nonce
          );
          let signature = STANDARD.encode(key.sign(canonical.as_bytes()).to_bytes());

          body = serde_json::json!({
            "server": server,
            "deviceId": info.device_id,
            "timestamp": timestamp,
            "nonce": nonce,
            "signature": signature,
          });
        }
      }
    }
  }

  let response = http()?
    .post(format!("{}/launcher/session/ticket", api_base()))
    .bearer_auth(&token)
    .json(&body)
    .send()
    .await
    .map_err(|e| format!("{}: {e}", crate::tr!("Сеть недоступна", "Network unavailable")))?;

  match response.status().as_u16() {
    401 => {
      let _ = delete_token();
      return Err(crate::tr!("Сессия истекла, войдите заново", "Session expired, sign in again").to_string());
    }
    403 => {
      let body = response.text().await.unwrap_or_default();

      if body.contains("SERVER_UNAVAILABLE") {
        return Err(
          crate::tr!("Сервер сейчас закрыт для входа", "This server is closed for joining").to_string(),
        );
      }

      if body.contains("DEVICE_") {
        return Err(
          crate::tr!(
            "Устройство лаунчера не подтверждено. Подтвердите его на app.fasberry.fun -> Настройки -> Устройства",
            "This launcher device is not approved. Approve it at app.fasberry.fun -> Settings -> Devices"
          )
          .to_string(),
        );
      }

      return Err(format!(
        "{}: 403",
        crate::tr!("Не удалось получить пропуск на вход", "Failed to get a join ticket")
      ));
    }
    200 => {}
    status => {
      return Err(format!(
        "{}: {status}",
        crate::tr!("Не удалось получить пропуск на вход", "Failed to get a join ticket")
      ));
    }
  }

  let payload = response
    .json::<ApiEnvelope<TicketPayload>>()
    .await
    .map_err(|e| format!("join ticket payload: {e}"))?
    .data;

  Ok(payload.ticket)
}

pub fn dash_uuid(id: &str) -> String {
  // Only plain hex is sliced: indexing a 32-byte string at byte offsets panics
  // when the id contains multi-byte characters.
  let valid = id.len() == 32 && id.chars().all(|c| c.is_ascii_hexdigit());

  if !valid {
    return id.to_string();
  }

  format!(
    "{}-{}-{}-{}-{}",
    &id[0..8],
    &id[8..12],
    &id[12..16],
    &id[16..20],
    &id[20..32]
  )
}

/// Exchanges the launcher session for a Yggdrasil game token. The token is what
/// the client uses to join; the proxy validates it through our session server.
pub async fn request_game_session() -> Result<GameSession, String> {
  let Some(token) = load_token() else {
    return Err(crate::tr!("Сначала войдите в лаунчер", "Sign in to the launcher first").to_string());
  };

  let response = http()?
    .post(format!("{}/yggdrasil/authserver/authenticate", api_base()))
    .bearer_auth(&token)
    .json(&serde_json::json!({}))
    .send()
    .await
    .map_err(|e| format!("{}: {e}", crate::tr!("Сеть недоступна", "Network unavailable")))?;

  match response.status().as_u16() {
    200 => {}
    401 => {
      let _ = delete_token();
      return Err(crate::tr!("Сессия истекла, войдите заново", "Session expired, sign in again").to_string());
    }
    status => {
      return Err(format!(
        "{}: {status}",
        crate::tr!("Не удалось получить игровой токен", "Failed to get a game token")
      ));
    }
  }

  let payload = response
    .json::<GameAuthResponse>()
    .await
    .map_err(|e| format!("game token payload: {e}"))?;

  Ok(GameSession {
    access_token: payload.access_token,
    uuid: dash_uuid(&payload.selected_profile.id),
  })
}

#[tauri::command]
pub async fn auth_logout() -> Result<(), String> {
  if let Some(token) = load_token() {
    let _ = http()?
      .post(format!("{}/auth/client/logout", api_base()))
      .bearer_auth(&token)
      .send()
      .await;
  }

  delete_token()
}
