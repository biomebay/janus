# agent notes: build toolkit

Read this before touching build scripts or CI. The hard rules in `../AGENTS.md`
still apply.

## Rules

1. Build only through `bun tools/build`. Do not add per-platform one-off scripts
   unless they are thin wrappers that only set env and call the toolkit.
2. Never bump the version by hand: it comes from the git tag. Do not edit
   `package.json`/`tauri.conf.json` versions during a build.
3. Never publish from a dirty tree. `--publish` uploads whatever is on disk, so
   `git status` must be clean first (CI builds from a tag, so this is automatic).
4. Tauri bundles require the matching host OS. `--target macos` on Linux/Windows
   is an error by design, not a bug to work around with cross compilation.
5. `--dry-run` first whenever you change `targets/` or `publish/`.
6. Updater signatures come from `tauri build` (`TAURI_SIGNING_PRIVATE_KEY`);
   never hand-write or fake them. A prod publish without `TAURI_UPDATER_PUBKEY`
   is refused on purpose (`ALLOW_UNSIGNED_RELEASE=true` overrides).
7. The updater endpoint is baked from the version: prerelease versions poll
   `dev`, stable versions poll `prod`. Never build a prerelease for `prod` or
   promote a prerelease to `prod`; `--publish --version` must match a tag at
   `HEAD`.

## Layout

```
tools/build/
  index.ts           CLI parsing and dispatch
  types.ts           shared types
  version.ts         git tag -> version
  targets/macos.ts   bun tauri build + tar of the .app
  targets/windows.ts bun tauri build + nsis/msi discovery
  publish/s3.ts      upload, sha256 sidecars, latest.json + per-version snapshot
  updater.ts         --config injection (pubkey/endpoint) for signed builds
```

Channel operations live in `tools/release.ts` (promote/rollback/list).

## Common failures

| Symptom | Cause |
|---|---|
| `macOS bundles must be built on macOS` | wrong host; run the mac job/runner |
| `no macOS artifacts found` | `bun tauri build` failed earlier; check `bundle/` path, including `--debug` |
| `missing env S3_ACCESS_KEY` | publish secrets not set |
| `latest.json` has empty `signature` | build ran without `TAURI_UPDATER_PUBKEY`; only allowed for dev builds |
| `refusing to publish an unsigned prod release` | set the updater vars/secrets or `ALLOW_UNSIGNED_RELEASE=true` |
| `WINDOWS_CERTIFICATE secret is required for prod releases` | add the base64 `.pfx` and its password secrets, or build a dev channel |
| `Invalid Authenticode signature` | missing/invalid timestamp or wrong certificate thumbprint; check the imported PFX and `WINDOWS_TIMESTAMP_URL` |
| updater says `no update available` right after publishing | version/endpoint channel mismatch: prerelease polls `dev`, stable polls `prod`; check the matching `<api>/releases/<channel>/latest.json` |
| version looks like `0.1.0+<sha>` | no git tag reachable in CI (`fetch-depth: 0` needed) |

## Touching CI

- Keep `fetch-depth: 0`, otherwise `git describe` cannot see tags.
- Secrets: `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `TAURI_SIGNING_PRIVATE_KEY`,
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `WINDOWS_CERTIFICATE` (base64 `.pfx`),
  `WINDOWS_CERTIFICATE_PASSWORD`. Vars: `S3_ENDPOINT`, `S3_BUCKET`,
  `PUBLIC_BASE_URL`, `PUBLIC_API_BASE`, `TAURI_UPDATER_PUBKEY`,
  `WINDOWS_TIMESTAMP_URL`, `WINDOWS_SIGN_DIGEST`, `WINDOWS_SIGN_TSP`,
  `RUNNER_MACOS`, `RUNNER_WINDOWS`.
- Windows Authenticode is applied by `tauri build` via `bundle.windows`
  (`certificateThumbprint` from the imported PFX). Prod requires the certificate
  secret; CI verifies the app exe, NSIS exe and MSI and removes the imported
  certificate afterwards.
- Self-hosted runners must have bun, rust with the matching target, and Xcode
  command line tools (macOS) or WebView2 + MSVC (Windows).
