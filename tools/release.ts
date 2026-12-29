#!/usr/bin/env bun
import { S3Client } from "bun";
import { parseArgs } from "node:util";
import type { Channel } from "./build/types";
import { mergeLatest, type LatestJson } from "./build/publish/s3";
import { isPrereleaseVersion } from "./build/version";

/**
 * Channel operations on the releases bucket.
 *
 * `publish` stores a snapshot per version (`launcher/<channel>/<version>/latest.json`),
 * so promoting and rolling back never needs a rebuild:
 *
 *   bun tools/release promote  --from dev --to prod --version 0.3.0
 *   bun tools/release rollback --channel prod --version 0.2.0
 *   bun tools/release assemble --channel prod --version 0.3.0
 *   bun tools/release list     --channel prod
 */

const BUCKET = process.env.S3_BUCKET ?? "releases";
const ENDPOINT = process.env.S3_ENDPOINT ?? "https://volume.biomebay.gg";
const API_BASE = (process.env.PUBLIC_API_BASE ?? "https://api.biomebay.gg").replace(/\/$/, "");

const client = new S3Client({
  endpoint: ENDPOINT,
  accessKeyId: process.env.S3_ACCESS_KEY ?? "",
  secretAccessKey: process.env.S3_SECRET_KEY ?? "",
  bucket: BUCKET,
});

const snapshotKey = (channel: Channel, version: string) =>
  `launcher/${channel}/${version}/latest.json`;

/** `/releases/<channel>/<version>/<platform>/<file>` -> bucket key. */
function keyFromUrl(url: string): string | null {
  const path = new URL(url).pathname;
  const marker = "/releases/";

  if (!path.startsWith(marker)) return null;

  return `launcher/${path.slice(marker.length)}`;
}

export function promotedKey(sourceKey: string, from: Channel, to: Channel): string {
  const sourcePrefix = `launcher/${from}/`;

  if (!sourceKey.startsWith(sourcePrefix)) {
    throw new Error(`artifact key ${sourceKey} is not in the ${from} channel`);
  }

  return `launcher/${to}/${sourceKey.slice(sourcePrefix.length)}`;
}

export function promotedUrl(url: string, from: Channel, to: Channel): string {
  const sourceMarker = `/releases/${from}/`;

  if (!url.includes(sourceMarker)) {
    throw new Error(`artifact url ${url} is not in the ${from} channel`);
  }

  return url.replace(sourceMarker, `/releases/${to}/`);
}

async function readSnapshot(channel: Channel, version: string): Promise<LatestJson> {
  const snapshot = await client
    .file(snapshotKey(channel, version))
    .json()
    .catch(() => null) as LatestJson | null;

  if (!snapshot) throw new Error(`no release ${channel}/${version} in the bucket`);

  return snapshot;
}

async function writeLatest(channel: Channel, snapshot: LatestJson): Promise<void> {
  const body = `${JSON.stringify(snapshot, null, 2)}\n`;

  await client.write(`launcher/${channel}/${snapshot.version}/latest.json`, body, {
    type: "application/json",
  });
  await client.write(`launcher/${channel}/latest.json`, body, { type: "application/json" });
}

async function promote(from: Channel, to: Channel, version: string): Promise<void> {
  if (to === "prod" && isPrereleaseVersion(version)) {
    throw new Error(`refusing to promote prerelease build ${version} to prod`);
  }

  const snapshot = await readSnapshot(from, version);

  if (snapshot.version !== version) {
    throw new Error(
      `snapshot ${from}/${version} declares version ${snapshot.version}, refusing to promote`,
    );
  }

  const rewritten: LatestJson = { ...snapshot, platforms: {} };

  for (const [platform, entry] of Object.entries(snapshot.platforms)) {
    const sourceKey = keyFromUrl(entry.url);

    if (!sourceKey) throw new Error(`unexpected artifact url: ${entry.url}`);

    const targetKey = promotedKey(sourceKey, from, to);
    const bytes = await client.file(sourceKey).arrayBuffer();

    await client.write(targetKey, bytes, { type: "application/octet-stream" });

    const checksum = `${sourceKey}.sha256`;
    const checksumBody = await client
      .file(checksum)
      .text()
      .catch(() => null);

    if (checksumBody) {
      await client.write(`${targetKey}.sha256`, checksumBody, { type: "text/plain" });
    }

    rewritten.platforms[platform] = {
      ...entry,
      url: promotedUrl(entry.url, from, to),
    };

    console.log(`[promote] ${platform}: ${sourceKey} -> ${targetKey}`);
  }

  await writeLatest(to, rewritten);
  console.log(`[promote] ${from}/${version} is now ${to} (${API_BASE}/${to === "prod" ? "prod" : to}/latest.json)`);
}

async function rollback(channel: Channel, version: string): Promise<void> {
  const snapshot = await readSnapshot(channel, version);

  await writeLatest(channel, snapshot);
  console.log(`[rollback] ${channel} latest.json now points at ${version}`);
}

/**
 * Rebuilds the channel file from the per-platform manifests of one version.
 * CI runs this after both platform jobs, so a parallel read-modify-write can
 * never leave one platform out of `latest.json`.
 */
async function assemble(channel: Channel, version: string): Promise<void> {
  const latest = await mergeLatest(client, `launcher/${channel}/latest.json`, channel, version, {
    requireSignature: process.env.REQUIRE_SIGNATURE === "true",
  });

  const platforms = Object.keys(latest.platforms).sort().join(", ") || "none";

  console.log(`[assemble] ${channel}/${version}: ${platforms}`);
}

async function list(channel: Channel): Promise<void> {
  const prefix = `launcher/${channel}/`;

  const result = await client.list({ prefix });
  const versions = (result?.contents ?? [])
    .map((file) => file.key ?? "")
    .filter((key) => key.startsWith(prefix) && key.endsWith("/latest.json"))
    // Only the per-version snapshot (`<version>/latest.json`); platform
    // manifests live one level deeper and are not releases of their own.
    .map((key) => key.slice(prefix.length, -"/latest.json".length))
    .filter((version) => version.length > 0 && !version.includes("/"))
    .sort();

  if (versions.length === 0) {
    console.log(`[list] no releases on channel ${channel}`);
    return;
  }

  const current = await client
    .file(`launcher/${channel}/latest.json`)
    .json()
    .catch(() => null) as LatestJson | null;

  for (const version of versions) {
    const marker = version === current?.version ? " (current)" : "";
    console.log(`  ${version}${marker}`);
  }
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      from: { type: "string" },
      to: { type: "string" },
      channel: { type: "string" },
      version: { type: "string" },
    },
    allowPositionals: true,
  });

  const command = positionals[0];

  function validChannel(value: string | undefined): value is Channel {
    return value === "dev" || value === "prod";
  }

  function usage(): never {
    console.log(`usage:
  bun tools/release promote  --from dev --to prod --version 0.3.0
  bun tools/release rollback --channel prod --version 0.2.0
  bun tools/release assemble --channel prod --version 0.3.0
  bun tools/release list     --channel prod

env: S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY, PUBLIC_API_BASE`);
    process.exit(2);
  }

  try {
    switch (command) {
      case "promote": {
        if (!validChannel(values.from) || !validChannel(values.to) || !values.version) usage();
        await promote(values.from, values.to, values.version!);
        break;
      }
      case "assemble": {
        if (!validChannel(values.channel) || !values.version) usage();
        await assemble(values.channel, values.version!);
        break;
      }
      case "rollback": {
        if (!validChannel(values.channel) || !values.version) usage();
        await rollback(values.channel, values.version!);
        break;
      }
      case "list": {
        if (!validChannel(values.channel)) usage();
        await list(values.channel);
        break;
      }
      default:
        usage();
    }
  } catch (error) {
    console.error(`[release] ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}
