import type { BuildOptions } from "./types";
import { isPrereleaseVersion } from "./version";

/** Default public origin of the release API (latest.json and artifact links). */
const DEFAULT_API_BASE = "https://api.biomebay.gg";

export type UpdaterConfig = {
  pubkey: string;
  endpoint: string;
};

export type WindowsSigningConfig = {
  certificateThumbprint: string;
  digestAlgorithm: string;
  timestampUrl: string;
  tsp: boolean;
};

/**
 * Authenticode signing uses a certificate already imported into the Windows
 * CurrentUser\My store. CI imports the secret PFX before the build; local
 * unsigned builds simply leave the env unset.
 */
export function resolveWindowsSigning(): WindowsSigningConfig | undefined {
  const certificateThumbprint = process.env.WINDOWS_CERTIFICATE_THUMBPRINT?.trim();

  if (!certificateThumbprint) return undefined;

  return {
    certificateThumbprint,
    digestAlgorithm: process.env.WINDOWS_SIGN_DIGEST?.trim() || "sha256",
    timestampUrl: process.env.WINDOWS_TIMESTAMP_URL?.trim() || "http://timestamp.digicert.com",
    tsp: process.env.WINDOWS_SIGN_TSP?.trim().toLowerCase() !== "false",
  };
}

/**
 * Updater configuration comes from the environment so no key material lives in
 * the repo: the public key is baked into the binary by CI
 * (`TAURI_UPDATER_PUBKEY`), the private key stays a build secret
 * (`TAURI_SIGNING_PRIVATE_KEY`).
 */
export function resolveUpdater(options: { version: string }): UpdaterConfig | undefined {
  const pubkey = process.env.TAURI_UPDATER_PUBKEY?.trim();

  if (!pubkey) return undefined;

  const apiBase = (process.env.PUBLIC_API_BASE ?? DEFAULT_API_BASE).replace(/\/$/, "");
  // The endpoint is baked into the binary, so it must follow the artifact's
  // version, not the build's output channel. A stable artifact can therefore be
  // promoted into prod without continuing to poll the dev channel.
  const channel = isPrereleaseVersion(options.version) ? "dev" : "prod";

  return {
    pubkey,
    endpoint: `${apiBase}/releases/${channel}/latest.json`,
  };
}

/** Base CSP values, mirrored from `src-tauri/tauri.conf.json`. A merged config
 * replaces array values as a whole, so the full list is passed explicitly. */
const CSP_CONNECT_SRC = ["'self'", "ipc:", "http://ipc.localhost", "https://api.biomebay.gg"];
const CSP_IMG_SRC = ["'self'", "asset:", "data:", "https://volume.biomebay.gg"];

/**
 * `tauri build` config merged over `tauri.conf.json`:
 * - updater artifacts + endpoint/pubkey for signed builds;
 * - the staging API origin in the CSP, otherwise the webview blocks every
 *   request and the UI shows nothing but network TypeErrors.
 */
export function buildConfig(options: BuildOptions): Record<string, unknown> {
  // The version comes from the git tag, so the bundle must be told about it:
  // tauri.conf.json keeps the checked-in default and the updater compares the
  // *bundle* version, not the file name.
  const config: Record<string, unknown> = { version: options.version };
  const bundle: Record<string, unknown> = {};

  if (options.updater) {
    bundle.createUpdaterArtifacts = true;
    config.plugins = {
      updater: {
        pubkey: options.updater.pubkey,
        endpoints: [options.updater.endpoint],
        // Reject a manifest whose announced version does not match the version
        // the artifact was signed for, so a tampered latest.json cannot pair a
        // higher version with an older signed build (rollback attack). The CLI
        // (>= 2.12) records the version in the signature's trusted comment.
        requireSignedVersion: true,
      },
    };
  }

  const windowsSigning = resolveWindowsSigning();
  if (windowsSigning) bundle.windows = windowsSigning;

  if (Object.keys(bundle).length > 0) config.bundle = bundle;

  if (options.apiBase) {
    config.app = {
      security: {
        csp: {
          "connect-src": [...new Set([...CSP_CONNECT_SRC, options.apiBase])],
          "img-src": [...new Set([...CSP_IMG_SRC, options.apiBase])],
        },
      },
    };
  }

  return config;
}

/** `tauri build` arguments for the merged config; empty for a plain prod build. */
export function buildArgs(options: BuildOptions): string[] {
  return ["--config", JSON.stringify(buildConfig(options))];
}

/**
 * Compile-time overrides baked into the Rust crate: the API origin and the
 * proxy host. Unset for prod, set by `--api` / `--proxy-host` for staging.
 */
export function buildEnv(options: BuildOptions): Record<string, string> {
  const env: Record<string, string> = {};

  if (options.apiBase) env.FASBERRY_API_BASE = options.apiBase;
  if (options.proxyHost) env.FASBERRY_PROXY_HOST = options.proxyHost;

  return env;
}

/** Rust `build.rs` reads this into the generated `UPDATER_ENABLED` constant. */
export function updaterEnv(options: BuildOptions): Record<string, string> {
  return options.updater ? { FASBERRY_UPDATER_ENABLED: "1" } : {};
}
