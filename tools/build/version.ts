import { $ } from "bun";

export function isPrereleaseVersion(version: string): boolean {
  return version.split("+")[0].includes("-");
}

/** Version comes from the git tag (`v0.2.0` -> `0.2.0`), never from a hand edited file. */
export async function resolveVersion(explicit?: string): Promise<string> {
  if (explicit) return explicit.replace(/^v/, "");

  // Only an exact tag is a release version; commits after it get the sha.
  const exact = (await $`git describe --tags --exact-match HEAD`.nothrow().text()).trim();
  if (exact) return exact.replace(/^v/, "");

  const tagged = (await $`git describe --tags --abbrev=0`.nothrow().text()).trim().replace(/^v/, "");
  const sha = (await $`git rev-parse --short HEAD`.nothrow().text()).trim();
  const pkg = (await Bun.file("package.json").json().catch(() => ({ version: "0.0.0" }))) as { version?: string };

  const base = tagged || pkg.version || "0.0.0";
  // Build metadata with `+` breaks S3 keys after URL decoding and does not
  // affect semver ordering; a prerelease suffix keeps dev builds sortable.
  return sha ? `${base}-dev.${sha}` : base;
}
