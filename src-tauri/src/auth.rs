use keyring::Entry;
use serde::{Deserialize, Serialize};

const KEYRING_SERVICE: &str = "fun.fasberry.launcher";
const KEYRING_ACCOUNT: &str = "session-token";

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

fn api_base() -> String {
  std::env::var("FASBERRY_API_URL").unwrap_or_else(|_| "https://api.fasberry.fun".to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSession {
  pub nickname: String,
  pub expires_at: String,
  #[serde(default)]
  pub debug: Option<bool>,
}

#[derive(Deserialize)]
struct ApiEnvelope<T> {
  data: T,
}

#[derive(Deserialize, Serialize)]
struct LoginPayload {
  nickname: String,
  token: String,
  expires_at: String,
  #[serde(default)]
  debug: Option<bool>,
}

#[derive(Deserialize, Serialize)]
struct ValidatePayload {
  nickname: String,
  expires_at: Option<String>,
  #[serde(default)]
  debug: Option<bool>,
}

fn http() -> Result<reqwest::Client, String> {
  reqwest::Client::builder()
    .user_agent("fasberry-launcher/0.1.0")
    .timeout(std::time::Duration::from_secs(15))
    .build()
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn auth_login(nickname: String, password: String) -> Result<AuthSession, String> {
  let response = http()?
    .post(format!("{}/auth/client/login", api_base()))
    .json(&serde_json::json!({ "nickname": nickname, "password": password }))
    .send()
    .await
    .map_err(|e| format!("network: {e}"))?;

  if !response.status().is_success() {
    return Err(match response.status().as_u16() {
      400 => "PASSWORD_OR_LOGIN_INCORRECT".to_string(),
      status => format!("login failed: {status}"),
    });
  }

  let payload = response
    .json::<ApiEnvelope<LoginPayload>>()
    .await
    .map_err(|e| format!("login payload: {e}"))?
    .data;

  save_token(&payload.token)?;

  Ok(AuthSession {
    nickname: payload.nickname,
    expires_at: payload.expires_at,
    debug: payload.debug,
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
    .map_err(|e| format!("network: {e}"))?;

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

  Ok(Some(AuthSession {
    nickname: payload.nickname,
    expires_at: payload.expires_at.unwrap_or_default(),
    debug: payload.debug,
  }))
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
