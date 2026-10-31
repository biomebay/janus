import { $ } from "bun";

/** Version comes from the git tag (`v0.2.0` -> `0.2.0`), never from a hand edited file. */
export async function resolveVersion(explicit?: string): Promise<string> {
  if (explicit) return explicit.replace(/^v/, "");

  const tagged = await $`git describe --tags --abbrev=0`.nothrow().text();
  if (tagged.trim()) return tagged.trim().replace(/^v/, "");

  const sha = (await $`git rev-parse --short HEAD`.nothrow().text()).trim();
  const pkg = (await Bun.file("package.json").json().catch(() => ({ version: "0.0.0" }))) as { version?: string };

  return sha ? `${pkg.version ?? "0.0.0"}+${sha}` : pkg.version ?? "0.0.0";
}
