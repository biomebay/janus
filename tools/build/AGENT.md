# agent notes: build toolkit

Read this before touching build scripts or CI.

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
6. Both platforms are unsigned on purpose. Do not add ad-hoc signing or fake
   signatures to `latest.json`.

## Layout

```
tools/build/
  index.ts           CLI parsing and dispatch
  types.ts           shared types
  version.ts         git tag -> version
  targets/macos.ts   bun tauri build + tar of the .app
  targets/windows.ts bun tauri build + nsis/msi discovery
  publish/s3.ts      upload, sha256 sidecars, latest.json
```

## Common failures

| Symptom | Cause |
|---|---|
| `macOS bundles must be built on macOS` | wrong host; run the mac job/runner |
| `no macOS artifacts found` | `bun tauri build` failed earlier; check `bundle/` path, including `--debug` |
| `missing env S3_ACCESS_KEY` | publish secrets not set |
| `latest.json` has empty `signature` | expected until signing is configured |
| version looks like `0.1.0+<sha>` | no git tag reachable in CI (`fetch-depth: 0` needed) |

## Touching CI

- Keep `fetch-depth: 0`, otherwise `git describe` cannot see tags.
- Secrets: `S3_ACCESS_KEY`, `S3_SECRET_KEY`. Vars: `S3_ENDPOINT`, `S3_BUCKET`,
  `PUBLIC_BASE_URL`, `RUNNER_MACOS`, `RUNNER_WINDOWS`.
- Self-hosted runners must have bun, rust with the matching target, and Xcode
  command line tools (macOS) or WebView2 + MSVC (Windows).
