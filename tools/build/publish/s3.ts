import { S3Client } from "bun";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { Artifact, Channel } from "../types";

export type UpdaterEntry = { signature: string; url: string };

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
};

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
  const previous = await client.file(latestKey).json<LatestJson>().catch(() => null);

  const platforms = { ...(previous?.platforms ?? {}) };
  // Only the first artifact of THIS build wins per platform (Windows setup over
  // msi, macOS app over dmg); previous values are always replaced.
  const seen = new Set<string>();

  for (const entry of uploaded) {
    if (seen.has(entry.artifact.platform)) continue;

    seen.add(entry.artifact.platform);
    platforms[entry.artifact.platform] = {
      // Unsigned builds: Tauri's updater requires a signature, so keep it empty
      // until signing keys are configured.
      signature: "",
      url: entry.url,
    };
  }

  const latest: LatestJson = {
    version: options.version,
    notes: options.notes ?? "",
    pub_date: new Date().toISOString(),
    platforms,
  };

  await client.write(latestKey, `${JSON.stringify(latest, null, 2)}\n`, { type: "application/json" });
  console.log(`[publish] updated ${publicBase}/${options.channel}/latest.json`);
}
