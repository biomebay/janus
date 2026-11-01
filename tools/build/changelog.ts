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

  // Explicit tag: notes for that tag. Dev build: notes since the nearest tag.
  const tagged = run(["tag", "-l", current]).trim() !== "";
  const rev = tagged ? current : "HEAD";
  const exact = tagged && run(["describe", "--tags", "--exact-match", rev]).trim() !== "" ? rev : "";
  const from = exact
    ? run(["describe", "--tags", "--abbrev=0", `${exact}^`]).trim()
    : run(["describe", "--tags", "--abbrev=0", rev]).trim();
  const range = from ? `${from}..${rev}` : rev;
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
