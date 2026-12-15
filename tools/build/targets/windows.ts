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

  for (const [dir, pattern, kind, canonical] of [
    ["nsis", /\.exe$/, "setup", "Biomebay.exe"],
    ["msi", /\.msi$/, "msi", "Biomebay.msi"],
  ] as const) {
    const target = path.join(bundle, dir);
    const files = (await fs.readdir(target).catch(() => [] as string[])).filter((name) => pattern.test(name));
    const versioned: string[] = [];

    for (const file of files) {
      if (file === canonical) continue;
      const stat = await fs.stat(path.join(target, file)).catch(() => null);
      if (stat && (file.includes(options.version) || stat.mtimeMs >= since)) versioned.push(file);
    }

    let fresh = versioned;

    if (fresh.length === 0) {
      const stat = await fs.stat(path.join(target, canonical)).catch(() => null);
      if (stat && stat.mtimeMs >= since) fresh = [canonical];
    }

    if (fresh.length > 1) {
      throw new Error(`multiple ${kind} artifacts in ${target}: ${fresh.join(", ")}`);
    }

    for (const file of fresh) {
      let filePath = path.join(target, file);
      let sigPath = `${filePath}.sig`;

      // Tauri signs the NSIS installer for the updater (`<setup>.exe.sig`); the
      // msi has no signature and stays a manual download only.
      const signature = await fs.readFile(sigPath, "utf8").catch(() => undefined);

      // Publish a stable, version-free artifact name; the version already lives
      // in the release URL and latest.json.
      if (file !== canonical) {
        const renamed = path.join(target, canonical);
        await fs.rm(renamed, { force: true }).catch(() => undefined);
        await fs.rename(filePath, renamed);
        filePath = renamed;
        if (signature !== undefined) {
          const renamedSig = `${renamed}.sig`;
          await fs.rm(renamedSig, { force: true }).catch(() => undefined);
          await fs.rename(sigPath, renamedSig).catch(() => undefined);
          sigPath = renamedSig;
        }
      }

      artifacts.push({
        platform: "windows-x86_64",
        path: filePath,
        fileName: canonical,
        kind,
        signature: signature?.trim(),
      });
    }
  }

  return artifacts;
}
