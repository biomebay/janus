#!/usr/bin/env bun
/**
 * Mirrors Temurin JREs into the content bucket and rebuilds the launcher's JRE
 * index. The game host downloads from volume.biomebay.gg instead of GitHub,
 * which is slow for some players.
 *
 *   S3_ACCESS_KEY=... S3_SECRET_KEY=... bun tools/publish-jre.ts 17 21 25
 *
 * Writes:
 *   resourcepack/java/<major>/<archive>
 *   resourcepack/java/index.json
 */
import { S3Client } from "bun";
import crypto from "node:crypto";

const TARGETS = [
  { os: "mac", arch: "aarch64", key: "macos-aarch64" },
  { os: "windows", arch: "x64", key: "windows-x64" },
];

const majors = process.argv.slice(2).map(Number).filter((value) => Number.isFinite(value));
if (majors.length === 0) majors.push(17, 21, 25);

const accessKeyId = process.env.S3_ACCESS_KEY;
const secretAccessKey = process.env.S3_SECRET_KEY;
if (!accessKeyId || !secretAccessKey) {
  console.error("missing S3_ACCESS_KEY / S3_SECRET_KEY");
  process.exit(1);
}

const endpoint = (process.env.S3_ENDPOINT ?? "https://volume.biomebay.gg").replace(/\/$/, "");
const bucket = process.env.S3_BUCKET ?? "static";
const client = new S3Client({ endpoint, accessKeyId, secretAccessKey, bucket });
const INDEX_KEY = "resourcepack/java/index.json";

type Index = Record<string, Record<string, { url: string; sha256: string; name: string }>>;

const index = (await client.file(INDEX_KEY).json().catch(() => ({}))) as Index;

const writeIndex = async () => {
  await client.write(INDEX_KEY, JSON.stringify(index, null, 2), { type: "application/json" });
};

for (const major of majors) {
  index[major] ??= {};

  for (const target of TARGETS) {
    const query = new URLSearchParams({
      architecture: target.arch,
      image_type: "jre",
      os: target.os,
      vendor: "eclipse",
    });

    const response = await fetch(`https://api.adoptium.net/v3/assets/latest/${major}/hotspot?${query}`);
    if (!response.ok) {
      console.error(`[jre ${major}/${target.key}] metadata ${response.status}`);
      continue;
    }

    const assets = (await response.json()) as Array<{
      binary: { package: { link: string; checksum: string; name: string } };
    }>;

    const pkg = assets[0]?.binary.package;
    if (!pkg) {
      console.error(`[jre ${major}/${target.key}] no package`);
      continue;
    }

    const download = await fetch(pkg.link);
    if (!download.ok) {
      console.error(`[jre ${major}/${target.key}] download ${download.status}`);
      continue;
    }

    const body = new Uint8Array(await download.arrayBuffer());
    const sha256 = crypto.createHash("sha256").update(body).digest("hex");

    if (sha256 !== pkg.checksum) {
      console.error(`[jre ${major}/${target.key}] checksum mismatch`);
      continue;
    }

    const key = `resourcepack/java/${major}/${pkg.name}`;
    await client.write(key, body, { type: "application/octet-stream" });

    index[major][target.key] = {
      url: `${endpoint}/${bucket}/${key}`,
      sha256,
      name: pkg.name,
    };

    console.log(`[jre ${major}/${target.key}] ${pkg.name} (${body.byteLength} bytes)`);
    await writeIndex();
  }
}

await writeIndex();
console.log(`[jre] index ${INDEX_KEY}`);
