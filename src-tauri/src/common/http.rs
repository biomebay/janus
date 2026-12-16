use std::sync::OnceLock;
use std::time::Duration;

include!(concat!(env!("OUT_DIR"), "/build_env.rs"));

pub fn api_base() -> &'static str {
  if API_BASE_OVERRIDE.is_empty() {
    "https://api.fasberry.fun"
  } else {
    API_BASE_OVERRIDE
  }
}

pub fn volume_base() -> &'static str {
  if VOLUME_BASE_OVERRIDE.is_empty() {
    "https://volume.fasberry.fun"
  } else {
    VOLUME_BASE_OVERRIDE
  }
}

fn https_host(url: &str) -> Option<&str> {
  let rest = url.strip_prefix("https://")?;
  let host = rest.split(['/', '?', '#']).next()?;
  // Reject userinfo and strip a port before comparing hosts.
  let host = host.rsplit_once('@').map_or(host, |(_, host)| host);
  let host = host.split(':').next()?;

  (!host.is_empty()).then_some(host)
}

/// Only exact API host gets the session token; volume is S3 and rejects bearer headers.
pub fn needs_auth(url: &str) -> bool {
  let Some(host) = https_host(url) else {
    return false;
  };

  Some(host) == https_host(api_base())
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

/// Resumes an interrupted download when the server supports Range requests.
pub async fn http_get_range(url: &str, offset: u64) -> Result<reqwest::Response, String> {
  let mut request = http_client()?
    .get(url)
    .header("Range", format!("bytes={offset}-"));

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

#[cfg(test)]
mod tests {
  use super::{api_base, needs_auth, volume_base};

  #[test]
  fn only_api_requests_carry_the_session_token() {
    assert!(needs_auth(&format!("{}/server/status", api_base())));
    assert!(!needs_auth(&format!("{}/static/arts/1.png", volume_base())));
    assert!(!needs_auth("https://api.fasberry.fun.attacker.tld/status"));
    assert!(!needs_auth("http://api.fasberry.fun/status"));
  }
}

