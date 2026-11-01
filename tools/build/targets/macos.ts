import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";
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

  console.log(`[macos] bun ${args.join(" ")}`);
  // The Rust crate embeds this as the build date shown in the in-game HUD.
  if (!options.dryRun) await $`bun ${args}`.env({ ...process.env, FASBERRY_BUILD_DATE: options.builtAt });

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

  // Order matters: `publish` keeps the first artifact per platform for
  // `latest.json`, and the download link must be the dmg a human can mount.
  // The `.app.tar.gz` is still uploaded for the (disabled) updater.
  for (const dmg of dmgs.filter((name) => name.endsWith(".dmg"))) {
    for (const platform of platforms) {
      artifacts.push({ platform, path: path.join(dmgDir, dmg), fileName: dmg, kind: "dmg" });
    }
  }

  for (const app of apps.filter((name) => name.endsWith(".app"))) {
    const appPath = path.join(appDir, app);
    const archive = path.join(appDir, `${app}.tar.gz`);

    if (!options.dryRun) await $`tar -czf ${archive} -C ${appDir} ${app}`.quiet();
    for (const platform of platforms) {
      artifacts.push({ platform, path: archive, fileName: `${app}.tar.gz`, kind: "app" });
    }
  }

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error(`no macOS artifacts found in ${root}`);
  }

  return artifacts;
}
