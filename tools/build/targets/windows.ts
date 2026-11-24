import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";
import { buildArgs, buildEnv, updaterEnv } from "../updater";
import { bundleRoot } from "./bundle";

const TRIPLE = "x86_64-pc-windows-msvc";

export async function buildWindows(options: BuildOptions): Promise<Artifact[]> {
  if (!options.dryRun && process.platform !== "win32") {
    throw new Error("Windows bundles must be built on Windows (run this target on the Windows runner)");
  }

  const args = ["tauri", "build", "--target", TRIPLE];
  if (options.debug) args.push("--debug");
  args.push(...buildArgs(options));

  const started = Date.now();
  console.log(`[windows] bun ${args.join(" ")}`);
  // The Rust crate embeds this as the build date shown in the in-game HUD.
  if (!options.dryRun) {
    await $`bun ${args}`.env({
      ...process.env,
      ...updaterEnv(options),
      ...buildEnv(options),
      FASBERRY_BUILD_DATE: options.builtAt,
    });
  }

  const artifacts = await collectWindows(options, started);

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error("no Windows artifacts found in the bundle directory");
  }

  return artifacts;
}

/**
 * Collects the bundles of one build. Artifacts that are neither named after the
 * version nor written after `since` are ignored: the bundle directory survives
 * between builds, and publishing a leftover installer would be silent.
 */
export async function collectWindows(options: BuildOptions, since: number): Promise<Artifact[]> {
  const bundle = await bundleRoot(options.debug ? "debug" : "release", TRIPLE);
  const artifacts: Artifact[] = [];

  for (const [dir, pattern, kind] of [
    ["nsis", /\.exe$/, "setup"],
    ["msi", /\.msi$/, "msi"],
  ] as const) {
    const target = path.join(bundle, dir);
    const files = await fs.readdir(target).catch(() => [] as string[]);
    const fresh: string[] = [];

    for (const file of files.filter((name) => pattern.test(name))) {
      const stat = await fs.stat(path.join(target, file)).catch(() => null);
      if (stat && (file.includes(options.version) || stat.mtimeMs >= since)) fresh.push(file);
    }

    if (fresh.length > 1) {
      throw new Error(`multiple ${kind} artifacts in ${target}: ${fresh.join(", ")}`);
    }

    for (const file of fresh) {
      // Tauri signs the NSIS installer for the updater (`<setup>.exe.sig`); the
      // msi has no signature and stays a manual download only.
      const signature = await fs.readFile(path.join(target, `${file}.sig`), "utf8").catch(() => undefined);

      artifacts.push({
        platform: "windows-x86_64",
        path: path.join(target, file),
        fileName: file,
        kind,
        signature: signature?.trim(),
      });
    }
  }

  return artifacts;
}
