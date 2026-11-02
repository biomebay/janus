export type Target = "macos" | "windows";
export type Channel = "dev" | "prod";
export type Arch = "arm64" | "x64" | "universal";

export type BuildOptions = {
  target: Target;
  channel: Channel;
  version: string;
  arch: Arch;
  debug: boolean;
  dryRun: boolean;
  /** ISO timestamp of this build, passed to the Rust crate as FASBERRY_BUILD_DATE. */
  builtAt: string;
  notes?: string;
  /** Set when the build is signed for the in-app updater (see build/updater.ts). */
  updater?: { pubkey: string; endpoint: string };
  /** Overrides for staging builds: API origin and the proxy the game connects to. */
  apiBase?: string;
  proxyHost?: string;
};

export type Artifact = {
  platform: "darwin-aarch64" | "darwin-x86_64" | "windows-x86_64";
  path: string;
  fileName: string;
  kind: "app" | "dmg" | "setup" | "msi";
  /** Tauri minisign signature; present for the artifact the updater downloads. */
  signature?: string;
};
