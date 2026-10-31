# build toolkit

One entry point for building the launcher on any platform and publishing the
result to the S3 (rustfs) releases bucket.

```bash
bun tools/build --target macos                 # arm64 release build
bun tools/build --target macos --debug         # debug build, devtools inside
bun tools/build --target macos --arch universal
bun tools/build --target windows               # run this on Windows
bun tools/build --target windows --publish --channel prod
bun tools/build --dry-run --publish            # print the plan only
```

The version is always taken from the git tag (`v0.3.0` -> `0.3.0`); if no tag
is reachable the build gets `0.1.0+<sha>` so artifacts are never ambiguous.

## Targets

| Target | Where it must run | Output |
|---|---|---|
| `macos` | macOS (Tauri bundles cannot be cross-built) | `Fasberry.app` (archived as `.app.tar.gz`) + `.dmg` |
| `windows` | Windows | NSIS `.exe` + `.msi` |

`--arch` only affects macOS: `arm64` (default), `x64`, `universal`.

## Publishing

`--publish` uploads to the bucket and refreshes `latest.json`:

```
fasberry/<channel>/<version>/<platform>/<file>
fasberry/<channel>/<version>/<platform>/<file>.sha256
fasberry/<channel>/latest.json
```

Release notes are generated from git (`git log <prev-tag>..HEAD`) unless
`--notes` is passed, and stored per version:

```
fasberry/<channel>/<version>/notes.md
```

On a tag push CI also creates a GitHub Release with the same notes.

`latest.json` follows the Tauri updater schema; `signature` stays empty until
signing keys are configured, which is fine while updater is disabled.

Dev builds are also mirrored into the public content bucket under a stable name,
so testers keep one link per platform:

```
fasberry/dev/windows-x86_64/Fasberry-dev-x64-setup.exe
fasberry/dev/darwin-aarch64/Fasberry-dev-arm64.dmg
fasberry/dev/darwin-x86_64/Fasberry-dev-x64.dmg
```

Environment for publishing:

| Variable | Default | Meaning |
|---|---|---|
| `S3_ENDPOINT` | `https://volume.fasberry.fun` | rustfs public endpoint (S3 API via Traefik) |
| `S3_BUCKET` | `releases` | bucket name |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | - | rustfs credentials, required |
| `PUBLIC_BASE_URL` | `<endpoint>/<bucket>` | prefix used in `latest.json` URLs |
| `S3_STATIC_BUCKET` | `static` | public bucket used for dev mirrors |
| `PUBLIC_STATIC_BASE` | `<endpoint>/<static bucket>` | prefix of the mirrored URLs |

## CI

`.github/workflows/build.yml` builds on tag push (`v*`) or manually, using a
matrix of native runners:

- macOS -> `vars.RUNNER_MACOS` (fallback `macos-latest`)
- Windows -> `vars.RUNNER_WINDOWS` (fallback `windows-latest`)

Point the variables at self-hosted runners (labels `[self-hosted, macOS]` /
`[self-hosted, Windows]`) to stop burning hosted minutes. Secrets needed:
`S3_ACCESS_KEY`, `S3_SECRET_KEY`; optional vars: `S3_ENDPOINT`, `S3_BUCKET`,
`PUBLIC_BASE_URL`.

## Signing

Both platforms are intentionally unsigned for now:

- macOS: Gatekeeper will complain on first launch (`right click -> Open`);
- Windows: SmartScreen warning, no Authenticode signature.

When signing is added, keep it inside `targets/*.ts` and fill `signature` in
`latest.json`.
