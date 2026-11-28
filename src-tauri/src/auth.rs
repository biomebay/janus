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

/// API origin: the build-time value (`--api`, staging) with an optional runtime
/// override for debugging. `common::api_base` stays the single source of truth.
pub fn api_base() -> String {
  std::env::var("FASBERRY_API_URL").unwrap_or_else(|_| crate::common::api_base().to_string())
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
    .user_agent("fasberry-launcher/0.1.0")
    .timeout(std::time::Duration::from_secs(15))
    .build()
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn auth_login(nickname: String, password: String) -> Result<LoginOutcome, String> {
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

  Ok(LoginOutcome::Session {
    nickname: payload.nickname,
    expires_at: payload.expires_at,
    avatar: payload.avatar.unwrap_or_default(),
    debug: payload.debug,
  })
}

#[tauri::command]
pub async fn auth_login_2fa(challenge: String, code: String) -> Result<AuthSession, String> {
  let response = http()?
    .post(format!("{}/auth/client/login/2fa", api_base()))
    .json(&serde_json::json!({ "challenge": challenge, "code": code }))
    .send()
    .await
    .map_err(|e| format!("network: {e}"))?;

  if !response.status().is_success() {
    return Err(match response.status().as_u16() {
      400 => "TWO_FACTOR_INVALID".to_string(),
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
    avatar: payload.avatar.unwrap_or_default(),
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
    avatar: payload.avatar.unwrap_or_default(),
    debug: payload.debug,
  }))
}

/// One-shot join ticket for the Velocity gate. The ticket is bound to the
/// account and the chosen backend and is consumed on login, so it only lives in
/// memory, the hosts file and the handshake.
pub async fn request_join_ticket(server: Option<&str>) -> Result<String, String> {
  let Some(token) = load_token() else {
    return Err(crate::tr!("Сначала войдите в лаунчер", "Sign in to the launcher first").to_string());
  };

  let response = http()?
    .post(format!("{}/launcher/session/ticket", api_base()))
    .bearer_auth(&token)
    .json(&serde_json::json!({ "server": server }))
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

/// Changes the password of the signed-in account. Returns the API error code
/// (`PASSWORD_OR_LOGIN_INCORRECT`, `PASSWORD_IS_UNSAFE`) so the UI can localize it.
#[tauri::command]
pub async fn auth_change_password(current_pass: String, new_pass: String) -> Result<(), String> {
  let Some(token) = load_token() else {
    return Err("UNAUTHORIZED".to_string());
  };

  let response = http()?
    .patch(format!("{}/auth/client/password", api_base()))
    .bearer_auth(&token)
    .json(&serde_json::json!({ "currentPass": current_pass, "newPass": new_pass }))
    .send()
    .await
    .map_err(|e| format!("{}: {e}", crate::tr!("Сеть недоступна", "Network unavailable")))?;

  match response.status().as_u16() {
    200 => Ok(()),
    401 => {
      let _ = delete_token();
      Err("UNAUTHORIZED".to_string())
    }
    400 | 404 => {
      let body = response.text().await.unwrap_or_default();
      let code = serde_json::from_str::<serde_json::Value>(&body)
        .ok()
        .and_then(|value| value.get("error").and_then(|error| error.as_str()).map(str::to_string));

      Err(code.unwrap_or_else(|| "PASSWORD_CHANGE_FAILED".to_string()))
    }
    status => Err(format!("PASSWORD_CHANGE_FAILED: {status}")),
  }
}

#[tauri::command]
pub async fn auth_logout() -> Result<(), String> {  if let Some(token) = load_token() {
    let _ = http()?
      .post(format!("{}/auth/client/logout", api_base()))
      .bearer_auth(&token)
      .send()
      .await;
  }

  delete_token()
}
