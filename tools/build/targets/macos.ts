import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";
import { buildArgs, buildEnv, updaterEnv } from "../updater";
import { bundleRoot } from "./bundle";

function triple(options: BuildOptions): string {
  return options.arch === "universal"
    ? "universal-apple-darwin"
    : options.arch === "x64"
      ? "x86_64-apple-darwin"
      : "aarch64-apple-darwin";
}

export async function buildMacos(options: BuildOptions): Promise<Artifact[]> {
  if (!options.dryRun && process.platform !== "darwin") {
    throw new Error("macOS bundles must be built on macOS (run this target on the Mac runner)");
  }

  const args = ["tauri", "build"];
  if (options.debug) args.push("--debug");
  args.push("--target", triple(options));
  args.push(...buildArgs(options));

  const started = Date.now();
  console.log(`[macos] bun ${args.join(" ")}`);
  // The Rust crate embeds this as the build date shown in the in-game HUD.
  if (!options.dryRun) {
    await $`bun ${args}`.env({
      ...process.env,
      ...updaterEnv(options),
      ...buildEnv(options),
      FASBERRY_BUILD_DATE: options.builtAt,
    });
  }

  const artifacts = await collectMacos(options, started);

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error("no macOS artifacts found in the bundle directory");
  }

  return artifacts;
}

/**
 * Collects the bundles of one build. Artifacts that are neither named after the
 * version nor written after `since` are ignored: the bundle directory survives
 * between builds, and publishing a leftover installer would be silent.
 */
export async function collectMacos(options: BuildOptions, since: number): Promise<Artifact[]> {
  const root = await bundleRoot(options.debug ? "debug" : "release", triple(options));
  const appDir = path.join(root, "macos");
  const dmgDir = path.join(root, "dmg");

  const fresh = async (dir: string, suffix: string) => {
    const names = await fs.readdir(dir).catch(() => [] as string[]);
    const result: string[] = [];

    for (const name of names.filter((entry) => entry.endsWith(suffix))) {
      const stat = await fs.stat(path.join(dir, name)).catch(() => null);
      if (stat && (name.includes(options.version) || stat.mtimeMs >= since)) result.push(name);
    }

    return result;
  };

  const apps = await fresh(appDir, ".app");
  const dmgs = await fresh(dmgDir, ".dmg");

  if (dmgs.length > 1) throw new Error(`multiple dmg artifacts in ${dmgDir}: ${dmgs.join(", ")}`);
  if (apps.length > 1) throw new Error(`multiple app artifacts in ${appDir}: ${apps.join(", ")}`);

  const artifacts: Artifact[] = [];
  const platforms: Artifact["platform"][] =
    options.arch === "x64"
      ? ["darwin-x86_64"]
      : options.arch === "universal"
        ? ["darwin-aarch64", "darwin-x86_64"]
        : ["darwin-aarch64"];

  // The dmg is what a human downloads; `publish` prefers a signed
  // `.app.tar.gz` for `latest.json`, which is what the in-app updater fetches.
  for (const dmg of dmgs) {
    for (const platform of platforms) {
      artifacts.push({ platform, path: path.join(dmgDir, dmg), fileName: dmg, kind: "dmg" });
    }
  }

  for (const app of apps) {
    const archive = path.join(appDir, `${app}.tar.gz`);
    const signaturePath = `${archive}.sig`;

    // With createUpdaterArtifacts Tauri produces the archive and its signature
    // itself; only unsigned (updater-disabled) builds need our own tar.
    const tauriArchive = await fs
      .stat(archive)
      .then(() => true)
      .catch(() => false);

    if (!tauriArchive && !options.dryRun) await $`tar -czf ${archive} -C ${appDir} ${app}`.quiet();

    const signature = await fs.readFile(signaturePath, "utf8").catch(() => undefined);

    for (const platform of platforms) {
      artifacts.push({
        platform,
        path: archive,
        fileName: `${app}.tar.gz`,
        kind: "app",
        signature: signature?.trim(),
      });
    }
  }

  return artifacts;
}
