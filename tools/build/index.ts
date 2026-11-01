#!/usr/bin/env bun
import { parseArgs } from "node:util";
import { resolveVersion } from "./version";
import { collectNotes } from "./changelog";
import type { Arch, Channel, Target } from "./types";
import { publish } from "./publish/s3";
import { buildMacos } from "./targets/macos";
import { buildWindows } from "./targets/windows";

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    target: { type: "string", default: "auto" },
    channel: { type: "string", default: "dev" },
    arch: { type: "string", default: "arm64" },
    version: { type: "string" },
    notes: { type: "string" },
    publish: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    debug: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
  allowPositionals: false,
});

function usage() {
  console.log(`usage: bun tools/build [options]

  --target macos|windows|auto   which platform to build (default: auto = current OS)
  --channel dev|prod            release channel (default: dev)
  --arch arm64|x64|universal    macOS architecture (default: arm64)
  --version X.Y.Z               override the version (default: git tag)
  --notes "text"                release notes (default: generated from git)
  --notes "text"                release notes for latest.json
  --publish                     upload artifacts to the releases bucket
  --dry-run                     print the plan without building or uploading
  --debug                       tauri debug build
  -h, --help

env for --publish: S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY, PUBLIC_BASE_URL`);
}

if (values.help) {
  usage();
  process.exit(0);
}

const target: Target =
  values.target === "auto"
    ? process.platform === "win32"
      ? "windows"
      : "macos"
    : (values.target as Target);

if (target !== "macos" && target !== "windows") {
  console.error(`unknown target: ${values.target}`);
  process.exit(2);
}

const channel = (values.channel ?? "dev") as Channel;
if (channel !== "dev" && channel !== "prod") {
  console.error(`unknown channel: ${values.channel}`);
  process.exit(2);
}

const arch = (values.arch ?? "arm64") as Arch;
const version = await resolveVersion(values.version);
const dryRun = Boolean(values["dry-run"]);
const debug = Boolean(values.debug);

console.log(`Fasberry build: target=${target} channel=${channel} version=${version} arch=${arch}${dryRun ? " (dry run)" : ""}`);

// Vite reads `.env`, while the repo keeps the public config in `.env.public`.
if (!dryRun) {
  try {
    const publicEnv = (await Bun.file(".env.public").text()).trimEnd();
    // Vite inlines these at build time, so the settings badge shows the exact
    // build the tester is running.
    // The UI shows the version and the moment this build was made, so a player can
  // tell how old the installed launcher is.
  const builtAt = new Date().toISOString();
  const buildEnv = `${publicEnv}\nVITE_BUILD_VERSION=${version}\nVITE_BUILD_CHANNEL=${channel}\nVITE_BUILD_DATE=${builtAt}\n`;
    await Bun.write(".env", buildEnv);
  } catch {
    console.log("[env] .env.public not found, using existing .env");
  }

  const install = await Bun.$`bun install --frozen-lockfile`.nothrow();
  if (install.exitCode !== 0) {
    console.log("[deps] lockfile out of date, running a plain bun install");
    await Bun.$`bun install`;
  }
}

const notes = values.notes ?? await collectNotes(version);

const options = { target, channel, version, arch, debug, dryRun, notes };
const artifacts = target === "macos" ? await buildMacos(options) : await buildWindows(options);

for (const artifact of artifacts) {
  console.log(`  ${artifact.platform}: ${artifact.path}`);
}

if (values.publish) {
  await publish(artifacts, { channel, version, notes, dryRun });
}
