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

/**
 * Stable public name for a dev build, so testers keep one link per platform
 * instead of digging into versioned keys.
 */
function mirrorName(artifact: Artifact): string | null {
  if (artifact.platform === "windows-x86_64") {
    return artifact.kind === "setup" ? "Fasberry-dev-x64-setup.exe" : null;
  }

  const arch = artifact.platform === "darwin-aarch64" ? "arm64" : "x64";

  if (artifact.kind === "dmg") return `Fasberry-dev-${arch}.dmg`;
  if (artifact.kind === "app") return `Fasberry-dev-${arch}.app.tar.gz`;

  return null;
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
  const publicBase = env("PUBLIC_BASE_URL", `${endpoint.replace(/\/$/, "")}/${bucketName}`);

  // Dev builds are also mirrored into the public content bucket: the releases
  // bucket stays private, but testers need a plain link.
  const staticBucket = env("S3_STATIC_BUCKET", "static");
  const staticBase = env("PUBLIC_STATIC_BASE", `${endpoint.replace(/\/$/, "")}/${staticBucket}`);
  const mirrorPrefix = "fasberry/dev";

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

    uploaded.push({ key, url: `${publicBase}/${key}`, sha256, size: body.byteLength, artifact });
  }

  if (options.channel === "dev" && !options.dryRun) {
    const statics = new S3Client({
      endpoint,
      accessKeyId: env("S3_ACCESS_KEY"),
      secretAccessKey: env("S3_SECRET_KEY"),
      bucket: staticBucket,
    });

    for (const entry of uploaded) {
      const name = mirrorName(entry.artifact);
      if (!name) continue;

      const key = `${mirrorPrefix}/${entry.artifact.platform}/${name}`;
      const body = await fs.readFile(entry.artifact.path);
      await statics.write(key, body, { type: "application/octet-stream" });
      console.log(`[publish] mirrored ${staticBase}/${key}`);
    }
  }

  if (options.dryRun) return;

  const notesKey = `${prefix}/notes.md`;
  await client.write(notesKey, `${options.notes ?? ""}\n`, { type: "text/markdown" });
  console.log(`[publish] notes -> ${notesKey}`);

  const latestKey = `fasberry/${options.channel}/latest.json`;
  const previous = await client.file(latestKey).json<LatestJson>().catch(() => null);

  const platforms = { ...(previous?.platforms ?? {}) };

  for (const entry of uploaded) {
    // Several artifacts share one platform (Windows setup + msi, macOS app + dmg):
    // keep the first one, it is the installable the updater expects.
    if (platforms[entry.artifact.platform]) continue;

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
  console.log(`[publish] updated ${publicBase}/${latestKey}`);
}
