import type { Artifact, BuildOptions } from "./types";
import { collectMacos } from "./targets/macos";
import { collectWindows } from "./targets/windows";

/**
 * How old a bundle may be when `--publish-only` picks it up. CI separates the
 * build (no bucket credentials) from the upload, so freshness is measured from
 * the start of that step rather than from the start of the build.
 */
export const MAX_ARTIFACT_AGE_HOURS = 6;

export function artifactSince(now = Date.now()): number {
  return now - MAX_ARTIFACT_AGE_HOURS * 60 * 60 * 1000;
}

/** Re-reads the artifacts of a finished build for a separate upload step. */
export async function collectArtifacts(options: BuildOptions, since: number): Promise<Artifact[]> {
  return options.target === "macos"
    ? collectMacos(options, since)
    : collectWindows(options, since);
}
