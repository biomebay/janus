use std::sync::OnceLock;
use std::time::Duration;

include!(concat!(env!("OUT_DIR"), "/build_env.rs"));

/// Public API origin, overridable at build time for staging (`API_BASE`).
pub fn api_base() -> &'static str {
  if API_BASE_OVERRIDE.is_empty() {
    "https://api.fasberry.fun"
  } else {
    API_BASE_OVERRIDE
  }
}

/// Public object-storage origin (`VOLUME_URL` at build time).
pub fn volume_base() -> &'static str {
  if VOLUME_BASE_OVERRIDE.is_empty() {
    "https://volume.fasberry.fun"
  } else {
    VOLUME_BASE_OVERRIDE
  }
}

/// Host of an absolute https url, without credentials or port.
fn https_host(url: &str) -> Option<&str> {
  let rest = url.strip_prefix("https://")?;
  let host = rest.split(['/', '?', '#']).next()?;
  // `https://user@host` must not pass as `user@host`, and a bare host must not
  // swallow the port.
  let host = host.rsplit_once('@').map_or(host, |(_, host)| host);
  let host = host.split(':').next()?;

  (!host.is_empty()).then_some(host)
}

/// Requests to our own API/volume carry the session token. Hosts are compared
/// exactly, so `api.fasberry.fun.attacker.tld` never sees the bearer token.
pub fn needs_auth(url: &str) -> bool {
  let Some(host) = https_host(url) else {
    return false;
  };

  Some(host) == https_host(volume_base()) || Some(host) == https_host(api_base())
}

pub fn http_client() -> Result<&'static reqwest::Client, String> {
  static CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

  CLIENT
    .get_or_init(|| {
      reqwest::Client::builder()
        .user_agent("janus/0.1.0")
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(180))
        .tcp_keepalive(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
    })
    .as_ref()
    .map_err(|e| e.clone())
}

pub async fn http_get(url: &str) -> Result<reqwest::Response, String> {
  let mut request = http_client()?.get(url);

  if needs_auth(url) {
    if let Some(token) = crate::auth::load_token() {
      request = request.header("Authorization", format!("Bearer {token}"));
    }
  }

  request
    .send()
    .await
    .map_err(|e| crate::diag::describe_reqwest(url, &e))
}

