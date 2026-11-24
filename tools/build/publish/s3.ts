import { S3Client } from "bun";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { Artifact, Channel } from "../types";

export type UpdaterEntry = { signature: string; url: string };

/** Platform keys Tauri understands; used to probe per-platform manifests. */
const KNOWN_PLATFORMS = ["darwin-aarch64", "darwin-x86_64", "windows-x86_64"] as const;

export type LatestJson = {
  version: string;
  notes: string;
  pub_date: string;
  platforms: Record<string, UpdaterEntry>;
};

export type PublishOptions = {
  channel: Channel;
  version: string;
  notes?: string;
  dryRun: boolean;
  /** Fail when an updater artifact has no signature (the launcher could not verify it). */
  requireSignature?: boolean;
  /** Platform jobs in CI stop after writing their per-platform manifest. */
  onlyPlatformManifests?: boolean;
};

/**
 * Reads the channel file, keeps whatever the other platform published, and
 * writes the merged result. Tauri validates the whole file, so entries without
 * a signature are dropped as soon as signed releases start shipping.
 */
export async function mergeLatest(
  client: S3Client,
  latestKey: string,
  channel: Channel,
  version: string,
  options: { notes?: string; requireSignature?: boolean },
): Promise<LatestJson> {
  const previous = await client
    .file(latestKey)
    .json()
    .catch(() => null) as LatestJson | null;

  const platforms: LatestJson["platforms"] = {};

  // Platform manifests of this version are the source of truth; the channel
  // file may still hold an older release, which must not leak into the result.
  let found = 0;

  for (const platform of KNOWN_PLATFORMS) {
    const manifest = await client
      .file(`fasberry/${channel}/${version}/${platform}/latest.json`)
      .json()
      .catch(() => null) as LatestJson | null;

    if (!manifest) continue;

    found += 1;

    for (const [name, entry] of Object.entries(manifest.platforms)) {
      platforms[name] = entry;
    }
  }

  if (found === 0 && previous?.version === version) {
    Object.assign(platforms, previous.platforms);
  }

  if (options.requireSignature) {
    for (const [platform, entry] of Object.entries(platforms)) {
      if (!entry.signature) delete platforms[platform];
    }
  }

  const latest: LatestJson = {
    version,
    notes: options.notes ?? previous?.notes ?? "",
    pub_date: new Date().toISOString(),
    platforms,
  };

  const body = `${JSON.stringify(latest, null, 2)}\n`;

  await client.write(latestKey, body, { type: "application/json" });

  return latest;
}

function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

/** Uploads build artifacts plus a per-channel latest.json to the releases bucket. */
export async function publish(artifacts: Artifact[], options: PublishOptions): Promise<void> {
  if (artifacts.length === 0) {
    console.log("[publish] nothing to upload");
    return;
  }

  const bucketName = env("S3_BUCKET", "releases");
  const endpoint = env("S3_ENDPOINT", "https://volume.fasberry.fun");
  const publicBase = env("PUBLIC_BASE_URL", "https://api.fasberry.fun/releases");

  const client = new S3Client({
    endpoint,
    accessKeyId: env("S3_ACCESS_KEY"),
    secretAccessKey: env("S3_SECRET_KEY"),
    bucket: bucketName,
  });

  const prefix = `fasberry/${options.channel}/${options.version}`;
  const uploaded: { key: string; url: string; sha256: string; size: number; artifact: Artifact }[] = [];

  for (const artifact of artifacts) {
    const key = `${prefix}/${artifact.platform}/${artifact.fileName}`;
    const body = await fs.readFile(artifact.path);
    const sha256 = crypto.createHash("sha256").update(body).digest("hex");

    console.log(`[publish] ${artifact.fileName} -> ${key} (${body.byteLength} bytes, sha256 ${sha256.slice(0, 12)}…)`);

    if (!options.dryRun) {
      await client.write(key, body, { type: "application/octet-stream" });
      await client.write(`${key}.sha256`, `${sha256}  ${artifact.fileName}\n`, { type: "text/plain" });
    }

    // The API exposes `/releases/<channel>/<version>/<platform>/<file>`; the
    // bucket prefix `fasberry/` stays internal.
    const publicUrl = `${publicBase}/${options.channel}/${options.version}/${artifact.platform}/${artifact.fileName}`;

    uploaded.push({ key, url: publicUrl, sha256, size: body.byteLength, artifact });
  }

  if (options.dryRun) return;

  const notesKey = `${prefix}/notes.md`;
  await client.write(notesKey, `${options.notes ?? ""}\n`, { type: "text/markdown" });
  console.log(`[publish] notes -> ${notesKey}`);

  const latestKey = `fasberry/${options.channel}/latest.json`;
  // One artifact per platform: a signed updater artifact beats an installer the
  // updater cannot verify (Windows setup with `.sig` over msi, macOS
  // `.app.tar.gz` over dmg).
  const selected = new Map<string, (typeof uploaded)[number]>();

  for (const entry of uploaded) {
    const current = selected.get(entry.artifact.platform);

    if (!current) {
      selected.set(entry.artifact.platform, entry);
      continue;
    }

    if (entry.artifact.signature && !current.artifact.signature) {
      selected.set(entry.artifact.platform, entry);
    }
  }

  for (const [platform, entry] of selected) {
    if (options.requireSignature && !entry.artifact.signature) {
      throw new Error(`no updater signature for ${platform}: refusing to publish an unverifiable update`);
    }
  }

  // Per-platform manifest: the release job merges them, so two parallel platform
  // jobs never overwrite each other's entry in the channel file.
  for (const [platform, entry] of selected) {
    const manifest: LatestJson = {
      version: options.version,
      notes: options.notes ?? "",
      pub_date: new Date().toISOString(),
      platforms: {
        [platform]: { signature: entry.artifact.signature ?? "", url: entry.url },
      },
    };

    await client.write(
      `${prefix}/${platform}/latest.json`,
      `${JSON.stringify(manifest, null, 2)}\n`,
      { type: "application/json" },
    );
  }

  if (options.onlyPlatformManifests) {
    console.log(`[publish] per-platform manifests written for ${[...selected.keys()].join(", ")}`);
    return;
  }

  const latest = await mergeLatest(client, latestKey, options.channel, options.version, {
    notes: options.notes ?? "",
    requireSignature: Boolean(options.requireSignature),
  });

  // Per-version snapshot: `rollback` republishes it without rebuilding.
  await client.write(`${prefix}/latest.json`, `${JSON.stringify(latest, null, 2)}\n`, {
    type: "application/json",
  });
  console.log(`[publish] updated ${publicBase}/${options.channel}/latest.json (version ${latest.version})`);
}
