//! Per-runtime Java management; JREs are cached under `<game_dir>/java/jre<major>`.

use serde::Deserialize;
use std::collections::HashMap;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};
use tauri::AppHandle;

const ADOPTIUM_API: &str = "https://api.adoptium.net/v3/assets/latest";
/// Prefer self-hosted JREs over the slow Adoptium CDN.
fn jre_index_url() -> String {
  format!("{}/static/resourcepack/java/index.json", crate::common::volume_base())
}

#[derive(Debug, Deserialize)]
struct AdoptiumAsset {
  binary: AdoptiumBinary,
}

#[derive(Debug, Deserialize)]
struct AdoptiumBinary {
  package: AdoptiumPackage,
}

#[derive(Debug, Deserialize)]
struct AdoptiumPackage {
  link: String,
  checksum: String,
  name: String,
}

#[derive(Debug, Clone, Deserialize)]
struct HostedJre {
  url: String,
  sha256: String,
  #[serde(default)]
  name: Option<String>,
}

type HostedIndex = HashMap<String, HashMap<String, HostedJre>>;

fn host_key() -> String {
  let os = match adoptium_os() {
    "mac" => "macos",
    other => other,
  };

  format!("{os}-{}", if adoptium_arch() == "aarch64" { "aarch64" } else { "x64" })
}

async fn hosted_jre(major: u32) -> Option<HostedJre> {
  let response = crate::common::http_get(&jre_index_url()).await.ok()?;
  let index: HostedIndex = response.error_for_status().ok()?.json().await.ok()?;

  index.get(&major.to_string())?.get(&host_key()).cloned()
}

fn adoptium_os() -> &'static str {
  if cfg!(target_os = "windows") {
    "windows"
  } else if cfg!(target_os = "macos") {
    "mac"
  } else {
    "linux"
  }
}

fn adoptium_arch() -> &'static str {
  match std::env::consts::ARCH {
    "aarch64" => "aarch64",
    _ => "x64",
  }
}

fn binary_name() -> &'static str {
  if cfg!(windows) { "java.exe" } else { "java" }
}

fn managed_root(game_dir: &Path, major: u32) -> PathBuf {
  crate::common::shared_java_dir(game_dir).join(format!("jre{major}"))
}

fn managed_binary(root: &Path) -> PathBuf {
  let relative = if cfg!(target_os = "macos") {
    Path::new("Contents").join("Home").join("bin").join(binary_name())
  } else {
    Path::new("bin").join(binary_name())
  };

  root.join(relative)
}

pub fn installed(game_dir: &Path, major: u32) -> Option<PathBuf> {
  let binary = managed_binary(&managed_root(game_dir, major));
  binary.is_file().then_some(binary)
}

pub async fn ensure_jre(
  app: &AppHandle,
  game_dir: &Path,
  major: u32,
  from: f64,
  to: f64,
  job: crate::common::Job,
  sink: &crate::common::Sink,
) -> Result<PathBuf, String> {
  if let Some(binary) = installed(game_dir, major) {
    crate::diag::info(format!("java {major}: using managed {}", binary.display()));
    return Ok(binary);
  }

  if let Some((binary, found)) = crate::common::java_for_major(major) {
    crate::diag::info(format!("java {major}: using Java {found} {}", binary.display()));
    return Ok(binary);
  }

  if let Some(jre) = hosted_jre(major).await {
    crate::diag::info(format!("java {major}: downloading self-hosted {}", jre.url));
    let name = jre.name.unwrap_or_else(|| {
      jre.url.rsplit('/').next().unwrap_or("jre.tar.gz").to_string()
    });

    return install_archive(app, game_dir, major, from, to, job, sink, &jre.url, &jre.sha256, &name).await;
  }

  crate::diag::info(format!("java {major}: downloading Temurin JRE"));
  download_jre(app, game_dir, major, from, to, job, sink).await
}

async fn download_jre(
  app: &AppHandle,
  game_dir: &Path,
  major: u32,
  from: f64,
  to: f64,
  job: crate::common::Job,
  sink: &crate::common::Sink,
) -> Result<PathBuf, String> {
  let url = format!(
    "{ADOPTIUM_API}/{major}/hotspot?architecture={}&image_type=jre&os={}&vendor=eclipse",
    adoptium_arch(),
    adoptium_os()
  );

  let assets = crate::retry::with_retry(app, &format!("Java {major}"), Some(job), || {
    let url = url.clone();
    Box::pin(async move {
      let response = crate::common::http_get(&url).await?;
      response
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json::<Vec<AdoptiumAsset>>()
        .await
        .map_err(|e| e.to_string())
    })
  })
  .await?;

  let package = assets
    .into_iter()
    .next()
    .map(|asset| asset.binary.package)
    .ok_or_else(|| format!("{}: {major}", crate::tr!("Нет JRE для Java", "No JRE build for Java")))?;

  install_archive(app, game_dir, major, from, to, job, sink, &package.link, &package.checksum, &package.name).await
}

#[allow(clippy::too_many_arguments)]
async fn install_archive(
  app: &AppHandle,
  game_dir: &Path,
  major: u32,
  from: f64,
  to: f64,
  job: crate::common::Job,
  sink: &crate::common::Sink,
  url: &str,
  checksum: &str,
  name: &str,
) -> Result<PathBuf, String> {
  let java_dir = crate::common::shared_java_dir(game_dir);
  fs::create_dir_all(&java_dir).map_err(|e| e.to_string())?;

  let archive = java_dir.join(format!(".download-{}", name.replace(['/', '\\'], "_")));
  let progress = crate::common::Progress::new(app, sink.clone(), format!("Java {major}"), from, to);

  crate::retry::download_verified(app, url, &archive, job, None, Some(&progress)).await?;

  if !crate::common::verify_sha256_async(archive.clone(), checksum.to_string()).await {
    let _ = fs::remove_file(&archive);
    return Err(format!(
      "{}: Java {major}",
      crate::tr!("Контрольная сумма JRE не совпала", "JRE checksum mismatch")
    ));
  }

  let staging = java_dir.join(format!(".staging-{major}"));
  let _ = fs::remove_dir_all(&staging);
  fs::create_dir_all(&staging).map_err(|e| e.to_string())?;

  // Unpacking a JRE blocks for seconds; keep it off the async runtime.
  let archive_path = archive.clone();
  let staging_path = staging.clone();
  let is_zip = name.ends_with(".zip");
  let extracted = tauri::async_runtime::spawn_blocking(move || {
    if is_zip {
      extract_zip(&archive_path, &staging_path)
    } else {
      extract_tar_gz(&archive_path, &staging_path)
    }
  })
  .await
  .map_err(|e| e.to_string())?;

  if let Err(error) = extracted {
    let _ = fs::remove_dir_all(&staging);
    let _ = fs::remove_file(&archive);
    return Err(error);
  }

  let source = single_directory(&staging);
  let root = managed_root(game_dir, major);
  let _ = fs::remove_dir_all(&root);

  if let Some(parent) = root.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }

  fs::rename(&source, &root).map_err(|e| e.to_string())?;
  let _ = fs::remove_dir_all(&staging);
  let _ = fs::remove_file(&archive);

  let binary = managed_binary(&root);

  if !binary.is_file() {
    return Err(format!(
      "{}: {}",
      crate::tr!("В архиве JRE нет java", "The JRE archive has no java binary"),
      binary.display()
    ));
  }

  crate::diag::info(format!("java {major}: installed {}", binary.display()));
  Ok(binary)
}

fn single_directory(staging: &Path) -> PathBuf {
  let Ok(entries) = fs::read_dir(staging) else {
    return staging.to_path_buf();
  };

  let entries: Vec<_> = entries.flatten().collect();

  if entries.len() == 1 && entries[0].file_type().map(|kind| kind.is_dir()).unwrap_or(false) {
    entries[0].path()
  } else {
    staging.to_path_buf()
  }
}

fn extract_zip(archive: &Path, target: &Path) -> Result<(), String> {
  let file = fs::File::open(archive).map_err(|e| e.to_string())?;
  let mut zip = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

  for index in 0..zip.len() {
    let mut entry = zip.by_index(index).map_err(|e| e.to_string())?;

    if entry.is_dir() {
      continue;
    }

    // `enclosed_name` rejects absolute paths and `..` above the archive root,
    // but embedded `..` (for example `jdk-21/../bin`) can reappear after the
    // top directory is stripped. Keep only normal components below it.
    let Some(enclosed) = entry.enclosed_name() else {
      continue;
    };

    let mut components = enclosed.components();
    components.next();
    let mut relative = PathBuf::new();
    let mut safe = true;

    for component in components {
      match component {
        Component::Normal(part) => relative.push(part),
        Component::CurDir => {}
        Component::Prefix(_) | Component::RootDir | Component::ParentDir => {
          safe = false;
          break;
        }
      }
    }

    if !safe || relative.as_os_str().is_empty() {
      continue;
    }

    let destination = target.join(&relative);

    if let Some(parent) = destination.parent() {
      fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let mut out = fs::File::create(&destination).map_err(|e| e.to_string())?;
    io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
  }

  Ok(())
}

fn extract_tar_gz(archive: &Path, target: &Path) -> Result<(), String> {
  let file = fs::File::open(archive).map_err(|e| e.to_string())?;
  let decoder = flate2::read::GzDecoder::new(file);
  let mut tar = tar::Archive::new(decoder);
  tar.set_preserve_permissions(true);
  tar.set_preserve_mtime(true);
  tar.unpack(target).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
  use super::{extract_tar_gz, extract_zip, managed_binary, managed_root, single_directory};
  use std::io::Write;

  #[test]
  fn jre_root_is_keyed_by_major() {
    let root = managed_root(std::path::Path::new("/games"), 21);

    assert_eq!(root, std::path::Path::new("/games/shared/java/jre21"));
    assert_eq!(
      managed_root(std::path::Path::new("/games"), 25),
      std::path::Path::new("/games/shared/java/jre25")
    );
    assert!(managed_binary(&root).ends_with(if cfg!(windows) {
      std::path::Path::new("bin/java.exe")
    } else if cfg!(target_os = "macos") {
      std::path::Path::new("Contents/Home/bin/java")
    } else {
      std::path::Path::new("bin/java")
    }));
  }

  #[test]
  fn single_directory_unwraps_the_archive_root() {
    let base = std::env::temp_dir().join(format!("janus-jre-{}", std::process::id()));
    let inner = base.join("jdk-21.0.1-jre");
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&inner).unwrap();
    std::fs::write(inner.join("marker"), b"x").unwrap();

    assert_eq!(single_directory(&base), inner);

    let _ = std::fs::remove_dir_all(&base);
  }

  #[test]
  fn tar_gz_archive_is_unpacked_as_is() {
    let base = std::env::temp_dir().join(format!("janus-jre-tar-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&base).unwrap();

    let mut tar = tar::Builder::new(Vec::new());
    let mut header = tar::Header::new_gnu();
    header.set_size(4);
    header.set_mode(0o755);
    header.set_cksum();
    tar.append_data(&mut header, "jdk-21/bin/java", &b"java"[..]).unwrap();
    let tar = tar.into_inner().unwrap();

    let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
    encoder.write_all(&tar).unwrap();
    let archive = base.join("jre.tar.gz");
    std::fs::write(&archive, encoder.finish().unwrap()).unwrap();

    let out = base.join("out");
    std::fs::create_dir_all(&out).unwrap();
    extract_tar_gz(&archive, &out).unwrap();

    assert!(out.join("jdk-21/bin/java").is_file());
    let _ = std::fs::remove_dir_all(&base);
  }

  #[test]
  fn zip_archive_loses_the_top_directory() {
    let base = std::env::temp_dir().join(format!("janus-jre-zip-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&base).unwrap();

    let archive = base.join("jre.zip");
    let mut writer = zip::ZipWriter::new(std::fs::File::create(&archive).unwrap());
    writer
      .start_file("jdk-21/bin/java.exe", zip::write::SimpleFileOptions::default())
      .unwrap();
    writer.write_all(b"java").unwrap();
    writer.finish().unwrap();

    let out = base.join("out");
    std::fs::create_dir_all(&out).unwrap();
    extract_zip(&archive, &out).unwrap();

    assert!(out.join("bin/java.exe").is_file());
    let _ = std::fs::remove_dir_all(&base);
  }

  #[test]
  fn zip_entries_cannot_step_out_after_stripping_the_root() {
    let base = std::env::temp_dir().join(format!("janus-jre-slip-root-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&base).unwrap();

    let archive = base.join("evil.zip");
    let mut writer = zip::ZipWriter::new(std::fs::File::create(&archive).unwrap());
    writer
      .start_file(
        "jdk-21/../injected/bin/java.exe",
        zip::write::SimpleFileOptions::default(),
      )
      .unwrap();
    writer.write_all(b"evil").unwrap();
    writer.finish().unwrap();

    let out = base.join("out");
    std::fs::create_dir_all(&out).unwrap();
    extract_zip(&archive, &out).unwrap();

    assert!(!base.join("injected").exists());
    let _ = std::fs::remove_dir_all(&base);
  }

  #[test]
  fn zip_entries_cannot_escape_the_target() {
    let base = std::env::temp_dir().join(format!("janus-jre-slip-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&base).unwrap();

    let archive = base.join("evil.zip");
    let mut writer = zip::ZipWriter::new(std::fs::File::create(&archive).unwrap());
    writer
      .start_file("jdk-21/bin/java", zip::write::SimpleFileOptions::default())
      .unwrap();
    writer.write_all(b"java").unwrap();
    writer
      .start_file("jdk-21/../../../escaped.txt", zip::write::SimpleFileOptions::default())
      .unwrap();
    writer.write_all(b"evil").unwrap();
    writer.finish().unwrap();

    let out = base.join("out");
    std::fs::create_dir_all(&out).unwrap();
    extract_zip(&archive, &out).unwrap();

    assert!(out.join("bin/java").is_file());
    assert!(!base.join("escaped.txt").exists());
    assert!(!base.parent().unwrap().join("escaped.txt").exists());
    let _ = std::fs::remove_dir_all(&base);
  }
}
