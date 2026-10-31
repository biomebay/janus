import fs from "node:fs/promises";
import path from "node:path";

/**
 * Tauri puts bundles under `target/<triple>/<profile>/bundle` when `--target`
 * is passed, and under `target/<profile>/bundle` otherwise. Older local builds
 * used the second layout, so both are checked.
 */
export async function bundleRoot(profile: "release" | "debug", triple: string): Promise<string> {
  const withTriple = path.join("src-tauri/target", triple, profile, "bundle");
  const exists = await fs
    .stat(withTriple)
    .then(() => true)
    .catch(() => false);

  return exists ? withTriple : path.join("src-tauri/target", profile, "bundle");
}
