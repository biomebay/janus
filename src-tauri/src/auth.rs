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
const TRUSTED_DEVICE_ACCOUNT: &str = "trusted-device";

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

fn trusted_device_entry() -> Result<Entry, String> {
  Entry::new(KEYRING_SERVICE, TRUSTED_DEVICE_ACCOUNT).map_err(|e| format!("keyring: {e}"))
}

fn load_trusted_device() -> Option<String> {
  trusted_device_entry().ok()?.get_password().ok()
}

fn save_trusted_device(token: &str) -> Result<(), String> {
  trusted_device_entry()?
    .set_password(token)
    .map_err(|e| format!("keyring trusted device save: {e}"))
}

fn delete_trusted_device() -> Result<(), String> {
  match trusted_device_entry()?.delete_credential() {
    Ok(()) => Ok(()),
    Err(keyring::Error::NoEntry) => Ok(()),
    Err(e) => Err(format!("keyring trusted device delete: {e}")),
  }
}

pub fn api_base() -> String {
  std::env::var("API_URL").unwrap_or_else(|_| crate::common::api_base().to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSession {
  pub nickname: String,
  pub expires_at: String,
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
  #[serde(default)]
  trusted_device: Option<String>,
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

pub(crate) fn http() -> Result<reqwest::Client, String> {
  reqwest::Client::builder()
    .user_agent(format!("BiomebayLauncher/{}", crate::common::version()))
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

/// Enrolls this launcher device; failure never blocks login.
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

  // Rotate the id when the keychain/device state diverged; the replacement waits for approval.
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

/// Returns status and raw body so callers can react to key mismatches.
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

fn current_device_id() -> Result<String, String> {
  read_device_info()
    .map(|info| info.device_id)
    .ok_or_else(|| "device metadata is missing".to_string())
}

fn sign_attestation_canonical(canonical: &str) -> Result<String, String> {
  let seed = load_device_key().ok_or_else(|| "device key is missing".to_string())?;
  let key = signing_key(&seed)?;

  Ok(STANDARD.encode(key.sign(canonical.as_bytes()).to_bytes()))
}

fn attestation_canonical_v2(
  nonce: &str,
  nickname: &str,
  server: &str,
  device_id: &str,
  loader: &str,
  mods_digest: &str,
) -> String {
  format!(
    "biomebay-attest-v2|{}|{}|{}|{}|{}|{}",
    nonce,
    nickname.to_lowercase(),
    server.to_lowercase(),
    device_id,
    loader.to_lowercase(),
    mods_digest.to_lowercase(),
  )
}

/// v2 signature: binds the runtime loader and the normalized mod-list digest.
pub(crate) fn sign_attestation_v2(
  nickname: &str,
  server: &str,
  nonce: &str,
  loader: &str,
  mods_digest: &str,
) -> Result<String, String> {
  let canonical = attestation_canonical_v2(
    nonce,
    nickname,
    server,
    &current_device_id()?,
    loader,
    mods_digest,
  );

  sign_attestation_canonical(&canonical)
}

#[tauri::command]
pub fn device_info() -> Option<DeviceInfo> {
  read_device_info()
}

#[tauri::command]
pub async fn auth_login(nickname: String, password: String) -> Result<LoginOutcome, String> {
  let mut body = serde_json::json!({ "nickname": nickname, "password": password });
  if let Some(trusted_device) = load_trusted_device() {
    body["trusted_device"] = serde_json::json!(trusted_device);
  }

  let response = http()?
    .post(format!("{}/auth/client/login", api_base()))
    .json(&body)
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
pub async fn auth_login_2fa(
  challenge: String,
  code: String,
  remember_device: Option<bool>,
) -> Result<AuthSession, String> {
  let mut body = serde_json::json!({ "challenge": challenge, "code": code });
  if let Some(remember_device) = remember_device {
    body["remember_device"] = serde_json::json!(remember_device);
  }

  let response = http()?
    .post(format!("{}/auth/client/login/2fa", api_base()))
    .json(&body)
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
  match (remember_device, payload.trusted_device.as_deref()) {
    (Some(true), Some(token)) => {
      if let Err(error) = save_trusted_device(token) {
        crate::diag::info(format!("trusted device save failed: {error}"));
      }
    }
    (Some(false), _) => {
      if let Err(error) = delete_trusted_device() {
        crate::diag::info(format!("trusted device delete failed: {error}"));
      }
    }
    _ => {}
  }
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

fn valid_qr_token(token: &str) -> bool {
  (8..=64).contains(&token.len())
    && token
      .chars()
      .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QrStart {
  pub token: String,
  pub url: String,
  pub expires_in: Option<u64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct QrStartPayload {
  token: String,
  url: String,
  #[serde(default)]
  expires_in: Option<u64>,
}

#[derive(Deserialize)]
struct QrStatusPayload {
  status: String,
}

#[derive(Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum QrPollOutcome {
  Pending,
  Expired,
  Session {
    nickname: String,
    #[serde(rename = "expiresAt")]
    expires_at: String,
    avatar: String,
    #[serde(rename = "deviceStatus")]
    device_status: Option<String>,
  },
}

#[tauri::command]
pub async fn auth_qr_start() -> Result<QrStart, String> {
  let response = http()?
    .post(format!("{}/auth/client/qr/generate", api_base()))
    .json(&serde_json::json!({ "visitorId": Uuid::new_v4().to_string() }))
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("qr generate network error: {e}"));
      "NETWORK".to_string()
    })?;

  if !response.status().is_success() {
    return Err(match response.status().as_u16() {
      429 => "TOO_MANY_REQUESTS".to_string(),
      status => format!("qr generate failed: {status}"),
    });
  }

  let payload = response
    .json::<ApiEnvelope<QrStartPayload>>()
    .await
    .map_err(|e| format!("qr generate payload: {e}"))?
    .data;

  Ok(QrStart {
    token: payload.token,
    url: payload.url,
    expires_in: payload.expires_in,
  })
}

#[tauri::command]
pub async fn auth_qr_poll(token: String) -> Result<QrPollOutcome, String> {
  if !valid_qr_token(&token) {
    return Ok(QrPollOutcome::Expired);
  }

  let response = http()?
    .get(format!("{}/auth/client/qr/status?token={token}", api_base()))
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("qr status network error: {e}"));
      "NETWORK".to_string()
    })?;

  if !response.status().is_success() {
    let code = response.status().as_u16();
    if code == 400 || code == 404 {
      return Ok(QrPollOutcome::Expired);
    }
    return Err(format!("qr status failed: {code}"));
  }

  let payload = response
    .json::<ApiEnvelope<QrStatusPayload>>()
    .await
    .map_err(|e| format!("qr status payload: {e}"))?
    .data;

  match payload.status.as_str() {
    "pending" => Ok(QrPollOutcome::Pending),
    "expired" => Ok(QrPollOutcome::Expired),
    "verified" => claim_qr_session(&token).await,
    _ => Ok(QrPollOutcome::Expired),
  }
}

async fn claim_qr_session(token: &str) -> Result<QrPollOutcome, String> {
  let response = http()?
    .post(format!("{}/auth/client/qr/claim?token={token}", api_base()))
    .send()
    .await
    .map_err(|e| {
      crate::diag::info(format!("qr claim network error: {e}"));
      "NETWORK".to_string()
    })?;

  if !response.status().is_success() {
    let code = response.status().as_u16();
    if code == 400 || code == 404 {
      return Ok(QrPollOutcome::Expired);
    }
    return Err(format!("qr claim failed: {code}"));
  }

  let payload = response
    .json::<ApiEnvelope<LoginPayload>>()
    .await
    .map_err(|e| format!("qr claim payload: {e}"))?
    .data;

  save_token(&payload.token)?;

  let device_status = match ensure_device(&payload.token).await {
    Ok(info) => Some(info.status),
    Err(error) => {
      crate::diag::info(format!("device enroll after QR login failed: {error}"));
      None
    }
  };

  Ok(QrPollOutcome::Session {
    nickname: payload.nickname,
    expires_at: payload.expires_at,
    avatar: payload.avatar.unwrap_or_default(),
    device_status,
  })
}

#[tauri::command]
pub async fn auth_qr_cancel(token: String) -> Result<(), String> {
  if !valid_qr_token(&token) {
    return Ok(());
  }

  let _ = http()?
    .post(format!("{}/auth/client/qr/cancel?token={token}", api_base()))
    .send()
    .await;

  Ok(())
}

/// One-shot join ticket for the Velocity gate.
pub async fn request_join_ticket(server: Option<&str>, nickname: &str) -> Result<String, String> {
  request_join_ticket_coded(server, nickname)
    .await
    .map_err(|error| error.message)
}

/// Stable error code for the in-game reconnect flow; the message stays localized.
pub(crate) struct TicketError {
  pub(crate) code: &'static str,
  pub(crate) message: String,
}

impl TicketError {
  fn new(code: &'static str, message: String) -> Self {
    Self { code, message }
  }
}

pub(crate) async fn request_join_ticket_coded(
  server: Option<&str>,
  nickname: &str,
) -> Result<String, TicketError> {
  let Some(token) = load_token() else {
    return Err(TicketError::new(
      "SESSION_EXPIRED",
      crate::tr!("Сначала войдите в лаунчер", "Sign in to the launcher first").to_string(),
    ));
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

  let response = http()
    .map_err(|error| TicketError::new("UNKNOWN", error))?
    .post(format!("{}/launcher/session/ticket", api_base()))
    .bearer_auth(&token)
    .json(&body)
    .send()
    .await
    .map_err(|e| {
      TicketError::new(
        "NETWORK",
        format!("{}: {e}", crate::tr!("Сеть недоступна", "Network unavailable")),
      )
    })?;

  match response.status().as_u16() {
    401 => {
      let _ = delete_token();
      return Err(TicketError::new(
        "SESSION_EXPIRED",
        crate::tr!("Сессия истекла, войдите заново", "Session expired, sign in again").to_string(),
      ));
    }
    403 => {
      let body = response.text().await.unwrap_or_default();

      if body.contains("SERVER_UNAVAILABLE") {
        return Err(TicketError::new(
          "SERVER_UNAVAILABLE",
          crate::tr!("Сервер сейчас закрыт для входа", "This server is closed for joining").to_string(),
        ));
      }

      if body.contains("DEVICE_INACTIVE") || body.contains("DEVICE_NOT_FOUND") || body.contains("DEVICE_") {
        return Err(TicketError::new(
          "DEVICE_INACTIVE",
          crate::tr!(
            "Устройство лаунчера не подтверждено. Подтвердите его на app.biomebay.gg -> Настройки -> Устройства",
            "This launcher device is not approved. Approve it at app.biomebay.gg -> Settings -> Devices"
          )
          .to_string(),
        ));
      }

      return Err(TicketError::new(
        "TICKET_REJECTED",
        format!(
          "{}: 403",
          crate::tr!("Не удалось получить пропуск на вход", "Failed to get a join ticket")
        ),
      ));
    }
    429 => {
      return Err(TicketError::new(
        "RATE_LIMITED",
        crate::tr!("Слишком много попыток входа", "Too many login attempts").to_string(),
      ));
    }
    200 => {}
    status => {
      return Err(TicketError::new(
        "UNKNOWN",
        format!(
          "{}: {status}",
          crate::tr!("Не удалось получить пропуск на вход", "Failed to get a join ticket")
        ),
      ));
    }
  }

  let payload = response
    .json::<ApiEnvelope<TicketPayload>>()
    .await
    .map_err(|e| TicketError::new("UNKNOWN", format!("join ticket payload: {e}")))?
    .data;

  Ok(payload.ticket)
}

fn server_runtime(server: &serde_json::Value) -> Option<crate::runtime::RuntimeDescriptor> {
  let value = server.get("runtime")?.clone();
  serde_json::from_value(value).ok()
}

/// True when the target server's client runtime, assets and content are on disk.
fn server_prepared(
  game_dir: &std::path::Path,
  server: &str,
  runtime: &crate::runtime::RuntimeDescriptor,
) -> bool {
  if !crate::common::valid_server_id(server) {
    return false;
  }

  let paths = crate::runtime::RuntimePaths::new(game_dir, runtime);

  if !paths.client.is_file() || !paths.version_json.is_file() {
    return false;
  }
  if !runtime.is_vanilla() && !paths.loader_json.is_file() {
    return false;
  }

  let Ok(manifest) = crate::common::read_json::<crate::mojang::VersionManifest>(&paths.version_json) else {
    return false;
  };
  let assets = crate::common::shared_assets_dir(game_dir);
  let index = assets.join("indexes").join(format!("{}.json", manifest.asset_index.id));

  if !index.is_file() || !assets.join("objects").is_dir() {
    return false;
  }

  crate::common::server_game_dir(game_dir, server).is_dir()
    && crate::common::server_state_dir(game_dir, server).join("content.state.json").is_file()
}

/// Compact public status/news/account payload for the in-game Biomebay menu.
pub(crate) async fn launcher_panel(
  nickname: &str,
  launch_server: Option<&str>,
) -> Result<serde_json::Value, String> {
  let client = http()?;
  let status_url = format!("{}/server/status?q=all", api_base());
  let news_url = format!("{}/news/list?limit=6", api_base());

  let (status_response, news_response) = tokio::join!(
    client.get(&status_url).send(),
    client.get(&news_url).send()
  );

  let status_response = status_response.map_err(|error| {
    crate::diag::info(format!("panel status network error: {error}"));
    "NETWORK".to_string()
  })?;
  if !status_response.status().is_success() {
    return Err(format!("PANEL_STATUS_HTTP_{}", status_response.status().as_u16()));
  }
  let status = status_response
    .json::<ApiEnvelope<serde_json::Value>>()
    .await
    .map_err(|error| format!("panel status payload: {error}"))?
    .data;
  let server_map = status
    .get("servers")
    .and_then(serde_json::Value::as_object)
    .ok_or_else(|| "PANEL_SERVERS_MISSING".to_string())?;

  let current = launch_server
    .map(str::to_string)
    .filter(|id| server_map.contains_key(id))
    .or_else(|| {
      server_map
        .iter()
        .find(|(_, server)| server.get("default").and_then(serde_json::Value::as_bool) == Some(true))
        .map(|(id, _)| id.clone())
    })
    .or_else(|| server_map.keys().next().cloned());

  let game_dir = crate::common::get_game_dir();
  let active_runtime_key = launch_server
    .filter(|id| server_map.contains_key(*id))
    .or(current.as_deref())
    .and_then(|id| server_map.get(id))
    .and_then(server_runtime)
    .map(|runtime| runtime.key());

  let mut servers: Vec<serde_json::Value> = server_map
    .iter()
    .map(|(id, server)| {
      let available = server.get("available").and_then(serde_json::Value::as_bool).unwrap_or(false);
      let is_current = current.as_deref() == Some(id.as_str());
      let runtime = server_runtime(server);
      let minecraft = runtime.as_ref().map(|runtime| runtime.minecraft.clone()).unwrap_or_default();
      let same_runtime = runtime
        .as_ref()
        .is_some_and(|runtime| Some(runtime.key()) == active_runtime_key);
      let prepared = runtime
        .as_ref()
        .is_some_and(|runtime| server_prepared(&game_dir, id, runtime));
      serde_json::json!({
        "id": id,
        "name": server.get("fullname").and_then(serde_json::Value::as_str).unwrap_or(id),
        "nameEn": server.get("fullname_en").and_then(serde_json::Value::as_str).unwrap_or(""),
        "online": server.get("online").and_then(serde_json::Value::as_u64).unwrap_or(0),
        "max": server.get("max").and_then(serde_json::Value::as_u64).unwrap_or(0),
        "available": available,
        "status": server.get("status").and_then(serde_json::Value::as_str).unwrap_or("offline"),
        "description": server.get("description").and_then(serde_json::Value::as_str).unwrap_or(""),
        "current": is_current,
        "joinable": available,
        "minecraft": minecraft,
        "sameRuntime": same_runtime,
        "prepared": prepared,
        "profile": crate::commands::panel_profile(id),
      })
    })
    .collect();
  servers.sort_by(|left, right| {
    let left_current = left.get("current").and_then(serde_json::Value::as_bool) == Some(true);
    let right_current = right.get("current").and_then(serde_json::Value::as_bool) == Some(true);
    right_current
      .cmp(&left_current)
      .then_with(|| {
        let left_id = left.get("id").and_then(serde_json::Value::as_str).unwrap_or("");
        let right_id = right.get("id").and_then(serde_json::Value::as_str).unwrap_or("");
        left_id.cmp(right_id)
      })
  });

  let news = match news_response {
    Ok(response) if response.status().is_success() => {
      match response.json::<ApiEnvelope<serde_json::Value>>().await {
        Ok(envelope) => envelope
          .data
          .get("data")
          .and_then(serde_json::Value::as_array)
          .map(|items| {
            items
              .iter()
              .take(6)
              .map(|item| {
                serde_json::json!({
                  "id": item.get("id").and_then(serde_json::Value::as_u64).unwrap_or(0),
                  "title": item.get("title").and_then(serde_json::Value::as_str).unwrap_or(""),
                  "description": item.get("description").and_then(serde_json::Value::as_str).unwrap_or(""),
                })
              })
              .collect::<Vec<_>>()
          })
          .unwrap_or_default(),
        Err(_) => Vec::new(),
      }
    }
    _ => Vec::new(),
  };

  let device = read_device_info();
  let account = serde_json::json!({
    "nickname": nickname,
    "deviceName": device.as_ref().map(|info| info.name.clone()).unwrap_or_default(),
    "deviceStatus": device.as_ref().map(|info| info.status.clone()).unwrap_or_else(|| "unknown".to_string()),
  });
  let proxy = status.get("proxy");
  let updated_at = status.get("updatedAt").and_then(serde_json::Value::as_str);

  Ok(serde_json::json!({
    "currentServer": current,
    "servers": servers,
    "news": news,
    "account": account,
    "proxy": {
      "online": proxy.and_then(|value| value.get("online")).and_then(serde_json::Value::as_u64).unwrap_or(0),
      "max": proxy.and_then(|value| value.get("max")).and_then(serde_json::Value::as_u64).unwrap_or(0),
    },
    "updatedAt": updated_at,
  }))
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

/// Exchanges the launcher session for a Yggdrasil game token.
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

#[cfg(test)]
mod tests {
  use super::attestation_canonical_v2;

  #[test]
  fn attestation_canonical_layout_matches_gate() {
    assert_eq!(
      attestation_canonical_v2(
        "nonce",
        "Steve",
        "Bisquite",
        "device-1",
        "Fabric",
        "a".repeat(64).as_str()
      ),
      format!("biomebay-attest-v2|nonce|steve|bisquite|device-1|fabric|{}", "a".repeat(64))
    );
  }
}
