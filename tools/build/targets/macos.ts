import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";
import { buildEnv, updaterArgs, updaterEnv } from "../updater";
import { bundleRoot } from "./bundle";

export async function buildMacos(options: BuildOptions): Promise<Artifact[]> {
  if (!options.dryRun && process.platform !== "darwin") {
    throw new Error("macOS bundles must be built on macOS (run this target on the Mac runner)");
  }

  const args = ["tauri", "build"];

  const triple =
    options.arch === "universal"
      ? "universal-apple-darwin"
      : options.arch === "x64"
        ? "x86_64-apple-darwin"
        : "aarch64-apple-darwin";

  if (options.debug) args.push("--debug");
  args.push("--target", triple);
  args.push(...updaterArgs(options));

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

  const root = await bundleRoot(options.debug ? "debug" : "release", triple);
  const appDir = path.join(root, "macos");
  const dmgDir = path.join(root, "dmg");

  const apps = await fs.readdir(appDir).catch(() => [] as string[]);
  const dmgs = await fs.readdir(dmgDir).catch(() => [] as string[]);

  const artifacts: Artifact[] = [];
  const platforms: Artifact["platform"][] =
    options.arch === "x64"
      ? ["darwin-x86_64"]
      : options.arch === "universal"
        ? ["darwin-aarch64", "darwin-x86_64"]
        : ["darwin-aarch64"];

  // The dmg is what a human downloads; `publish` prefers a signed
  // `.app.tar.gz` for `latest.json`, which is what the in-app updater fetches.
  for (const dmg of dmgs.filter((name) => name.endsWith(".dmg"))) {
    for (const platform of platforms) {
      artifacts.push({ platform, path: path.join(dmgDir, dmg), fileName: dmg, kind: "dmg" });
    }
  }

  for (const app of apps.filter((name) => name.endsWith(".app"))) {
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

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error(`no macOS artifacts found in ${root}`);
  }

  return artifacts;
}
