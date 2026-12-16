//! Account devices and sessions for the launcher; mutations need a step-up re-auth token.

use serde::{Deserialize, Serialize};

const REAUTH_HEADER: &str = "x-biomebay-reauth";

#[derive(Deserialize)]
struct ApiEnvelope<T> {
  data: T,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceView {
  id: String,
  device_id: String,
  name: String,
  platform: String,
  os_version: Option<String>,
  launcher_version: Option<String>,
  status: String,
  created_at: String,
  last_seen_at: Option<String>,
  last_ip: Option<String>,
  approved_at: Option<String>,
  revoked_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BrowserView {
  name: String,
  version: String,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct OsView {
  name: Option<String>,
  version_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PlatformView {
  #[serde(rename = "type")]
  kind: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionView {
  id: String,
  nickname: String,
  ip: String,
  created_at: String,
  last_seen: String,
  new_device: bool,
  browser: BrowserView,
  os: OsView,
  platform: PlatformView,
  client: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherSessions {
  current: String,
  sessions: Vec<SessionView>,
}

#[derive(Deserialize)]
struct RawBrowser {
  #[serde(default)]
  name: String,
  #[serde(default)]
  version: String,
}

#[derive(Deserialize)]
struct RawOs {
  #[serde(default)]
  name: Option<String>,
  #[serde(default, rename = "versionName")]
  version_name: Option<String>,
}

#[derive(Deserialize)]
struct RawPlatform {
  #[serde(default, rename = "type")]
  kind: Option<String>,
}

#[derive(Deserialize)]
struct RawSession {
  id: String,
  #[serde(default)]
  nickname: String,
  #[serde(default)]
  ip: String,
  #[serde(rename = "created_at")]
  created_at: String,
  #[serde(rename = "last_seen")]
  last_seen: String,
  #[serde(default, rename = "new_device")]
  new_device: bool,
  #[serde(default)]
  browser: Option<RawBrowser>,
  #[serde(default)]
  os: Option<RawOs>,
  #[serde(default)]
  platform: Option<RawPlatform>,
  #[serde(default)]
  client: Option<String>,
}

#[derive(Deserialize)]
struct RawSessions {
  current: String,
  sessions: Vec<RawSession>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReauthResult {
  token: String,
  expires_at: u64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RevokedSessions {
  removed: u32,
}

#[derive(Serialize)]
struct ReauthBody {
  password: String,
  #[serde(skip_serializing_if = "Option::is_none")]
  code: Option<String>,
}

fn token() -> Result<String, String> {
  crate::auth::load_token().ok_or_else(|| "SESSION_EXPIRED".to_string())
}

fn valid_id(value: &str) -> bool {
  !value.is_empty()
    && value.len() <= 128
    && value
      .chars()
      .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
}

async fn error_code(response: reqwest::Response) -> String {
  let status = response.status().as_u16();
  let body = response.text().await.unwrap_or_default();

  if status == 401 {
    let _ = crate::auth::delete_token();
  }

  if let Ok(value) = serde_json::from_str::<serde_json::Value>(&body) {
    if let Some(error) = value.get("error").and_then(|value| value.as_str()) {
      if !error.is_empty() {
        return error.to_string();
      }
    }
  }

  if status == 401 {
    "SESSION_EXPIRED".to_string()
  } else {
    format!("HTTP {status}")
  }
}

async fn read_data<T: for<'de> Deserialize<'de>>(
  request: reqwest::RequestBuilder,
) -> Result<T, String> {
  let response = request
    .send()
    .await
    .map_err(|error| format!("NETWORK: {error}"))?;

  if !response.status().is_success() {
    return Err(error_code(response).await);
  }

  let envelope = response
    .json::<ApiEnvelope<T>>()
    .await
    .map_err(|error| format!("PAYLOAD: {error}"))?;

  Ok(envelope.data)
}

async fn send_ok(request: reqwest::RequestBuilder) -> Result<(), String> {
  let response = request
    .send()
    .await
    .map_err(|error| format!("NETWORK: {error}"))?;

  if response.status().is_success() {
    return Ok(());
  }

  Err(error_code(response).await)
}

#[tauri::command]
pub async fn account_devices() -> Result<Vec<DeviceView>, String> {
  let token = token()?;
  let url = format!("{}/auth/devices/", crate::auth::api_base());

  read_data(crate::auth::http()?.get(&url).bearer_auth(token)).await
}

#[tauri::command]
pub async fn account_sessions() -> Result<LauncherSessions, String> {
  let token = token()?;
  let url = format!("{}/auth/client/sessions", crate::auth::api_base());
  let raw: RawSessions = read_data(crate::auth::http()?.get(&url).bearer_auth(token)).await?;

  let sessions = raw
    .sessions
    .into_iter()
    .map(|session| SessionView {
      id: session.id,
      nickname: session.nickname,
      ip: session.ip,
      created_at: session.created_at,
      last_seen: session.last_seen,
      new_device: session.new_device,
      browser: session
        .browser
        .map(|browser| BrowserView { name: browser.name, version: browser.version })
        .unwrap_or_default(),
      os: session
        .os
        .map(|os| OsView { name: os.name, version_name: os.version_name })
        .unwrap_or_default(),
      platform: PlatformView { kind: session.platform.and_then(|platform| platform.kind) },
      client: session.client,
    })
    .collect();

  Ok(LauncherSessions { current: raw.current, sessions })
}

#[tauri::command]
pub async fn account_reauth(password: String, code: Option<String>) -> Result<ReauthResult, String> {
  let token = token()?;
  let url = format!("{}/auth/client/reauth", crate::auth::api_base());
  let code = code.map(|value| value.trim().to_string()).filter(|value| !value.is_empty());

  read_data(
    crate::auth::http()?
      .post(&url)
      .bearer_auth(token)
      .json(&ReauthBody { password, code }),
  )
  .await
}

#[tauri::command]
pub async fn account_approve_device(id: String, reauth: String) -> Result<DeviceView, String> {
  if !valid_id(&id) {
    return Err("INVALID_ID".to_string());
  }
  let token = token()?;
  let url = format!("{}/auth/devices/{id}/approve", crate::auth::api_base());

  read_data(
    crate::auth::http()?
      .post(&url)
      .bearer_auth(token)
      .header(REAUTH_HEADER, reauth),
  )
  .await
}

#[tauri::command]
pub async fn account_revoke_device(id: String, reauth: String) -> Result<DeviceView, String> {
  if !valid_id(&id) {
    return Err("INVALID_ID".to_string());
  }
  let token = token()?;
  let url = format!("{}/auth/devices/{id}", crate::auth::api_base());

  read_data(
    crate::auth::http()?
      .delete(&url)
      .bearer_auth(token)
      .header(REAUTH_HEADER, reauth),
  )
  .await
}

#[tauri::command]
pub async fn account_revoke_session(id: String, reauth: String) -> Result<(), String> {
  if !valid_id(&id) {
    return Err("INVALID_ID".to_string());
  }
  let token = token()?;
  let url = format!("{}/auth/client/sessions/{id}", crate::auth::api_base());

  send_ok(
    crate::auth::http()?
      .delete(&url)
      .bearer_auth(token)
      .header(REAUTH_HEADER, reauth),
  )
  .await
}

#[tauri::command]
pub async fn account_revoke_all_sessions(reauth: String) -> Result<RevokedSessions, String> {
  let token = token()?;
  let url = format!("{}/auth/client/sessions/all", crate::auth::api_base());

  read_data(
    crate::auth::http()?
      .delete(&url)
      .bearer_auth(token)
      .header(REAUTH_HEADER, reauth),
  )
  .await
}
