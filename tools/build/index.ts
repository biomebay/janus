#!/usr/bin/env bun
import { parseArgs } from "node:util";
import { isPrereleaseVersion, resolveVersion } from "./version";
import { collectNotes } from "./changelog";
import type { Arch, Channel, Target } from "./types";
import { publish } from "./publish/s3";
import { buildMacos } from "./targets/macos";
import { buildWindows } from "./targets/windows";
import { MAX_ARTIFACT_AGE_HOURS, artifactSince, collectArtifacts } from "./artifacts";
import { resolveUpdater, resolveWindowsSigning } from "./updater";

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    target: { type: "string", default: "auto" },
    channel: { type: "string", default: "dev" },
    arch: { type: "string", default: "arm64" },
    version: { type: "string" },
    notes: { type: "string" },
    api: { type: "string" },
    "proxy-host": { type: "string" },
    publish: { type: "boolean", default: false },
    "publish-only": { type: "boolean", default: false },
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
  --api <url>                   API origin baked into the build (staging)
  --proxy-host <host>           proxy the game connects to (staging)
  --notes "text"                release notes for latest.json
  --publish                     upload artifacts to the releases bucket
  --publish-only                upload the artifacts of an earlier build, do not build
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
const publishOnly = Boolean(values["publish-only"]);
const shouldPublish = Boolean(values.publish) || publishOnly;
const requiresReleaseTag = channel === "prod" && (shouldPublish || (!dryRun && !publishOnly));

if (channel === "prod" && isPrereleaseVersion(version)) {
  throw new Error(`refusing a prerelease version on the prod channel: ${version}`);
}

if (requiresReleaseTag) {
  const head = (await Bun.$`git rev-parse HEAD`.nothrow().text()).trim();
  const tagRef = `refs/tags/v${version}`;
  const tagCommit = (await Bun.$`git rev-list -n 1 ${tagRef}`.nothrow().text()).trim();

  if (!head || !tagCommit || tagCommit !== head) {
    throw new Error(`refusing a production build from an untagged or mismatched HEAD: expected ${tagRef} at HEAD`);
  }
}

if (shouldPublish) {
  const dirty = (await Bun.$`git status --porcelain`.text()).trim();
  if (dirty && process.env.ALLOW_DIRTY_RELEASE !== "true") {
    throw new Error("refusing to publish from a dirty tree: commit the changes or set ALLOW_DIRTY_RELEASE=true");
  }

  if (values.version) {
    const head = (await Bun.$`git rev-parse HEAD`.nothrow().text()).trim();
    const tagRef = `refs/tags/v${version}`;
    const tagCommit = (await Bun.$`git rev-list -n 1 ${tagRef}`.nothrow().text()).trim();

    if (!head || !tagCommit || tagCommit !== head) {
      throw new Error(`refusing to publish --version ${version} unless ${tagRef} points at HEAD`);
    }
  }
}

console.log(
  `Biomebay ${publishOnly ? "publish" : "build"}: target=${target} channel=${channel} version=${version} arch=${arch}` +
    (dryRun ? " (dry run)" : ""),
);

// Vite inlines these at build time; the public endpoint defaults live in
// vite.config.ts and only change here when --api overrides them.
if (!dryRun && !publishOnly) {
  const buildEnv = [
    `VITE_BUILD_VERSION=${version}`,
    `VITE_BUILD_CHANNEL=${channel}`,
    ...(values.api ? [`VITE_API_URL=${values.api}`] : []),
  ].join("\n");
  await Bun.write(".env", buildEnv + "\n");

  const install = await Bun.$`bun install --frozen-lockfile`.nothrow();
  if (install.exitCode !== 0) {
    if (process.env.CI) {
      throw new Error("bun.lock is out of date: run bun install locally and commit the lockfile");
    }

    console.log("[deps] lockfile out of date, running a plain bun install");
    await Bun.$`bun install`;
  }
}

const notes = values.notes ?? await collectNotes(version);

const builtAt = new Date().toISOString();
const updater = resolveUpdater({ version });

const allowUnsigned = process.env.ALLOW_UNSIGNED_RELEASE === "true";

const windowsSigning = resolveWindowsSigning();

if (shouldPublish && !updater) {
  if (channel === "prod" && !allowUnsigned) {
    throw new Error(
      "refusing to publish an unsigned prod release: set TAURI_UPDATER_PUBKEY and the signing key, " +
        "or ALLOW_UNSIGNED_RELEASE=true to override",
    );
  }

  console.log("[updater] TAURI_UPDATER_PUBKEY is not set: artifacts stay unsigned and the in-app updater is disabled");
}

if (target === "windows" && shouldPublish && channel === "prod" && !windowsSigning && !allowUnsigned) {
  throw new Error(
    "refusing to publish an unsigned Windows prod release: set WINDOWS_CERTIFICATE_THUMBPRINT " +
      "(import the PFX first) or ALLOW_UNSIGNED_RELEASE=true to override",
  );
}

if (target === "windows" && !publishOnly) {
  console.log(
    windowsSigning
      ? `[signing] Authenticode enabled (${windowsSigning.digestAlgorithm}, ${windowsSigning.timestampUrl})`
      : "[signing] WINDOWS_CERTIFICATE_THUMBPRINT is not set: building an unsigned Windows installer",
  );
}

if (values.api && !values["proxy-host"]) {
  console.log("[staging] --api is set without --proxy-host: the game keeps connecting to play.biomebay.gg");
}

const options = {
  target,
  channel,
  version,
  arch,
  debug,
  dryRun,
  notes,
  builtAt,
  updater,
  apiBase: values.api,
  proxyHost: values["proxy-host"],
};
const artifacts = publishOnly
  ? await collectArtifacts(options, artifactSince())
  : target === "macos"
    ? await buildMacos(options)
    : await buildWindows(options);

for (const artifact of artifacts) {
  console.log(`  ${artifact.platform}: ${artifact.path}`);
}

if (publishOnly && artifacts.length === 0) {
  throw new Error("nothing to publish: no artifacts of this version were built in the last " + MAX_ARTIFACT_AGE_HOURS + "h");
}

if (shouldPublish) {
  await publish(artifacts, {
    channel,
    version,
    notes,
    dryRun,
    requireSignature: Boolean(updater),
  });
}
