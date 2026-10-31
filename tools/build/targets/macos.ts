import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";

const BUNDLE = "src-tauri/target/release/bundle";

export async function buildMacos(options: BuildOptions): Promise<Artifact[]> {
  if (!options.dryRun && process.platform !== "darwin") {
    throw new Error("macOS bundles must be built on macOS (run this target on the Mac runner)");
  }

  const args = ["tauri", "build"];

  if (options.debug) args.push("--debug");
  if (options.arch === "universal") args.push("--target", "universal-apple-darwin");
  else if (options.arch === "x64") args.push("--target", "x86_64-apple-darwin");
  else args.push("--target", "aarch64-apple-darwin");

  console.log(`[macos] bun ${args.join(" ")}`);
  if (!options.dryRun) await $`bun ${args}`;

  const root = options.debug ? BUNDLE.replace("/release/", "/debug/") : BUNDLE;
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

  for (const app of apps.filter((name) => name.endsWith(".app"))) {
    const appPath = path.join(appDir, app);
    const archive = path.join(appDir, `${app}.tar.gz`);

    if (!options.dryRun) await $`tar -czf ${archive} -C ${appDir} ${app}`.quiet();
    for (const platform of platforms) {
      artifacts.push({ platform, path: archive, fileName: `${app}.tar.gz`, kind: "app" });
    }
  }

  for (const dmg of dmgs.filter((name) => name.endsWith(".dmg"))) {
    for (const platform of platforms) {
      artifacts.push({ platform, path: path.join(dmgDir, dmg), fileName: dmg, kind: "dmg" });
    }
  }

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error(`no macOS artifacts found in ${root}`);
  }

  return artifacts;
}
