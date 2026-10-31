/**
 * Release notes for `version`, built from the commits since the previous tag.
 * Ran with `bun tools/build/changelog.ts <version>` it prints markdown, which
 * CI feeds to `gh release create`.
 */
export async function collectNotes(version: string): Promise<string> {
  const current = version.startsWith("v") ? version : `v${version}`;

  const run = (args: string[]): string => {
    const proc = Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "pipe" });
    return new TextDecoder().decode(proc.stdout);
  };

  // Tagged HEAD: take the tag before it. Untagged dev build: take the nearest tag.
  const exact = run(["describe", "--tags", "--exact-match", "HEAD"]).trim();
  const from = exact
    ? run(["describe", "--tags", "--abbrev=0", `${exact}^`]).trim()
    : run(["describe", "--tags", "--abbrev=0", "HEAD"]).trim();
  const range = from ? `${from}..HEAD` : "HEAD";
  const log = run(["log", range, "--no-merges", "--pretty=format:- %s (%h)"]);

  const lines = log
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return from ? `No changes since ${from}.` : "Initial release.";
  }

  const header = from ? `Changes since ${from}:` : "Changes:";
  return `${header}\n\n${lines.join("\n")}`;
}

if (import.meta.main) {
  const version = process.argv[2] ?? "HEAD";
  console.log(await collectNotes(version));
}
