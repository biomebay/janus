import { $ } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import type { Artifact, BuildOptions } from "../types";

const BUNDLE = "src-tauri/target/release/bundle";

export async function buildWindows(options: BuildOptions): Promise<Artifact[]> {
  if (!options.dryRun && process.platform !== "win32") {
    throw new Error("Windows bundles must be built on Windows (run this target on the Windows runner)");
  }

  const args = ["tauri", "build", "--target", "x86_64-pc-windows-msvc"];
  if (options.debug) args.push("--debug");

  console.log(`[windows] bun ${args.join(" ")}`);
  if (!options.dryRun) await $`bun ${args}`;

  const artifacts: Artifact[] = [];

  for (const [dir, pattern, kind] of [
    ["nsis", /\.exe$/, "setup"],
    ["msi", /\.msi$/, "msi"],
  ] as const) {
    const target = path.join(BUNDLE, dir);
    const files = await fs.readdir(target).catch(() => [] as string[]);

    for (const file of files.filter((name) => pattern.test(name))) {
      artifacts.push({
        platform: "windows-x86_64",
        path: path.join(target, file),
        fileName: file,
        kind,
      });
    }
  }

  if (artifacts.length === 0 && !options.dryRun) {
    throw new Error(`no Windows artifacts found in ${BUNDLE}`);
  }

  return artifacts;
}
