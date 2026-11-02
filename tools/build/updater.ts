import type { BuildOptions } from "./types";

/** Default public origin of the release API (latest.json and artifact links). */
const DEFAULT_API_BASE = "https://api.fasberry.fun";

export type UpdaterConfig = {
  pubkey: string;
  endpoint: string;
};

/**
 * Updater configuration comes from the environment so no key material lives in
 * the repo: the public key is baked into the binary by CI
 * (`TAURI_UPDATER_PUBKEY`), the private key stays a build secret
 * (`TAURI_SIGNING_PRIVATE_KEY`).
 */
export function resolveUpdater(options: { channel: string }): UpdaterConfig | undefined {
  const pubkey = process.env.TAURI_UPDATER_PUBKEY?.trim();

  if (!pubkey) return undefined;

  const apiBase = (process.env.PUBLIC_API_BASE ?? DEFAULT_API_BASE).replace(/\/$/, "");

  return {
    pubkey,
    endpoint: `${apiBase}/releases/${options.channel}/latest.json`,
  };
}

/**
 * `tauri build` arguments enabling updater artifacts for this build. Without
 * these the bundle is a plain installer and `latest.json` stays unsigned.
 */
export function updaterArgs(options: BuildOptions): string[] {
  if (!options.updater) return [];

  const config = {
    bundle: { createUpdaterArtifacts: true },
    plugins: {
      updater: {
        pubkey: options.updater.pubkey,
        endpoints: [options.updater.endpoint],
      },
    },
  };

  return ["--config", JSON.stringify(config)];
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

/** Rust reads `option_env!("FASBERRY_UPDATER_ENABLED")` to skip checks in plain builds. */
export function updaterEnv(options: BuildOptions): Record<string, string> {
  return options.updater ? { FASBERRY_UPDATER_ENABLED: "1" } : {};
}
