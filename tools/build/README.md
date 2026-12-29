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
| `macos` | macOS (Tauri bundles cannot be cross-built) | `Biomebay.app` (archived as `.app.tar.gz`) + `.dmg` |
| `windows` | Windows | `Biomebay.exe` (NSIS) + `Biomebay.msi` |

`--arch` only affects macOS: `arm64` (default), `x64`, `universal`.

## Publishing

`--publish` uploads to the bucket and refreshes `latest.json`:

```
launcher/<channel>/<version>/<platform>/<file>
launcher/<channel>/<version>/<platform>/<file>.sha256
launcher/<channel>/latest.json
```

Release notes are generated from git (`git log <prev-tag>..HEAD`) unless
`--notes` is passed, and stored per version:

```
launcher/<channel>/<version>/notes.md
```

On a tag push CI also creates a GitHub Release with the same notes.

`latest.json` follows the Tauri updater schema. Each platform entry points at
the artifact the in-app updater downloads (macOS `.app.tar.gz`, Windows
`Biomebay.exe`) and carries its minisign `signature`; the dmg/msi stay as manual
downloads.

A snapshot per version is written next to the artifacts
(`launcher/<channel>/<version>/latest.json`), which is what channel promotion and
rollback read.

Environment for publishing:

| Variable | Default | Meaning |
|---|---|---|
| `S3_ENDPOINT` | `https://volume.biomebay.gg` | rustfs public endpoint (S3 API via Traefik) |
| `S3_BUCKET` | `releases` | bucket name |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | - | rustfs credentials, required |
| `PUBLIC_BASE_URL` | `https://api.biomebay.gg/releases` | prefix used in `latest.json` URLs |

## CI

`.github/workflows/build.yml` builds on tag push (`v*`) or manually, using a
matrix of native runners:

- macOS -> `vars.RUNNER_MACOS` (fallback `macos-latest`)
- Windows -> `vars.RUNNER_WINDOWS` (fallback `windows-latest`)

Point the variables at self-hosted runners (labels `[self-hosted, macOS]` /
`[self-hosted, Windows]`) to stop burning hosted minutes. Secrets needed:
`S3_ACCESS_KEY`, `S3_SECRET_KEY`; optional vars: `S3_ENDPOINT`, `S3_BUCKET`,
`PUBLIC_BASE_URL`.

## Updater and signing

The launcher ships `tauri-plugin-updater`. Signing material never lives in the
repo:

| Variable | Kind | Meaning |
|---|---|---|
| `TAURI_UPDATER_PUBKEY` | CI var (public) | public minisign key baked into the build; also switches the updater on |
| `TAURI_SIGNING_PRIVATE_KEY` | CI secret | private key used by `tauri build` to sign updater artifacts |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | CI secret | password of the private key |
| `WINDOWS_CERTIFICATE` | CI secret | base64-encoded `.pfx` with the Authenticode code-signing certificate |
| `WINDOWS_CERTIFICATE_PASSWORD` | CI secret | password of the `.pfx` |
| `WINDOWS_CERTIFICATE_THUMBPRINT` | env | thumbprint of the imported certificate; toolkit injects it into `bundle.windows` |
| `WINDOWS_TIMESTAMP_URL` | var (optional) | RFC 3161 timestamp server (default `http://timestamp.digicert.com`) |
| `WINDOWS_SIGN_DIGEST` | var (optional) | Authenticode digest algorithm (default `sha256`) |
| `WINDOWS_SIGN_TSP` | var (optional) | `false` switches from RFC 3161 `/tr` to legacy `/t` timestamping |
| `PUBLIC_API_BASE` | var | origin of the release API (default `https://api.biomebay.gg`) |

CI imports `WINDOWS_CERTIFICATE` into `Cert:\CurrentUser\My`, puts its thumbprint in
`WINDOWS_CERTIFICATE_THUMBPRINT`, and `tools/build` adds `bundle.windows`
(`certificateThumbprint`, `digestAlgorithm`, `timestampUrl`, `tsp`) to the
`--config` override. Tauri signs the app exe, the NSIS installer and the MSI
with `signtool` before writing the updater `.sig`, so the updater signature and
the Authenticode signature stay in sync. A prod build fails when the certificate
secret is missing (unless `ALLOW_UNSIGNED_RELEASE=true`, set locally or as a repo
variable to allow an unsigned CI release); dev builds stay unsigned when it is
not configured. CI verifies each final artifact with `Get-AuthenticodeSignature`
(valid chain and expected thumbprint) and removes the imported certificate
afterwards.

Generate the base64 secret from the `.pfx` (keep the password in
`WINDOWS_CERTIFICATE_PASSWORD`):

```bash
base64 -w 0 certificate.pfx
```

Staging builds (`--api http://192.168.x.x:4204`) need the macOS local network
permission: the first launch shows a prompt (see `src-tauri/Info.plist`), and a
denied request can be re-enabled in System Settings -> Privacy & Security ->
Local Network.

`bun tools/build` enables `createUpdaterArtifacts` and injects the endpoint
(`<api>/releases/<channel>/latest.json`) via `tauri --config`, then passes the
signatures into `latest.json`. The endpoint channel follows the artifact's
version: prerelease versions (`-dev.…`, `-rc.…`) poll `dev`; stable versions
poll `prod`. `--publish` with an explicit `--version` requires the matching
`v<version>` tag to point at `HEAD`. `--publish --channel prod` also refuses
prerelease versions and unsigned builds unless `ALLOW_UNSIGNED_RELEASE=true` is
set.

Generate the key pair once:

```bash
bun tauri signer generate -w ~/.tauri/fasberry.key
# public key -> TAURI_UPDATER_PUBKEY (repo variable)
# private key + password -> TAURI_SIGNING_PRIVATE_KEY(_PASSWORD) (repo secrets)
```

Apple notarization for macOS is still missing: first launch there shows
Gatekeeper. Windows Authenticode is wired for CI when the certificate secrets are
configured; SmartScreen reputation builds up over releases signed with the same
certificate.

## Channels: promote and rollback

```bash
bun tools/release list     --channel prod
bun tools/release assemble --channel prod --version 0.3.0
bun tools/release promote  --from dev --to prod --version 0.3.0
bun tools/release rollback --channel prod --version 0.2.0
```

`publish` writes a per-platform manifest for the version, and CI runs
`assemble` after both platform jobs so the macOS and Windows entries cannot
overwrite each other in the channel file.

Promotion copies the signed artifacts of a version to the target channel and
rewrites that channel's `latest.json`; rollback republishes a stored version
snapshot. Promotion to `prod` accepts only stable versions, so a promoted
artifact keeps its production updater endpoint. Neither needs a rebuild, and
both use the same S3 env as `--publish`.
