# AGENTS.md - working in janus

Biomebay launcher: a Tauri 2 shell around a Solid + Reatom + UnoCSS UI, with the
Rust side owning auth, downloads, pack sync and the game process.

Launcher work is tracked in Plane (project Biomebay) - read
`standards/plane.md` before creating issues.

## Hard rules

- **Never commit or push without an explicit request.** Ask first, including for
  local commits.
- **Bun only.** `bun install`, `bun run ...`. The lockfile is `bun.lock`; never
  add `package-lock.json`/`pnpm-lock.yaml`.
- **The version comes from the git tag** (`tools/build/version.ts`). Do not bump
  `package.json` or `src-tauri/tauri.conf.json` by hand.
- **Publish only on request and only from a clean tree.** `bun tools/build
  --publish` uploads whatever is on disk.
- **Do not edit generated output:** `src/paraglide/`, `src/shared/sprite.gen.ts`,
  `dist/`, `src-tauri/target/`, `src-tauri/gen/`.
- **Every user-facing string exists in `ru` and `en`.** The frontend uses
  paraglide (`messages/*.json`), Rust uses `crate::tr!("ru", "en")`. No hardcoded
  text in components or commands.
- **Secrets stay out of the repo.** Public endpoint defaults live in
  `vite.config.ts`; `.env` is gitignored. The app talks to `api.fasberry.fun`
  only.

## Layout

- `src/pages/` - route screens: `main`, `news`, `auth`.
- `src/router.tsx` - the `ROUTES` table with `metadata` (origin/title).
- `src/shared/components/` - feature components and their `*.model.ts` (Reatom);
  `settings.model.ts`/`settings.tsx` is the reference for a model/component pair.
- `src/shared/ui/` - primitives: button, drawer, text-field, message, loader, ...
- `src/shared/lib/` - `client.ts` (ky instance + offline/401 handling), `cn.ts`,
  `format.ts`, `utils.ts`.
- `src/shared/const/` - static asset URLs.
- `src-tauri/src/commands/` - Tauri commands split by domain: `launch`, `install`,
  `catalog`, `disk`, `prefetch`.
- `src-tauri/src/` - `auth.rs` (login,
  session, join ticket, game token), `pack.rs` (modpack sync), `mojang.rs`
  (versions, libraries, arguments), `runtime.rs` (per-server client runtimes), `java.rs` (JRE by major),
  `settings.rs` (paths, java, locale),
  `update.rs` (self-update via `tauri-plugin-updater`),
  `common/` (cancel, paths, process, http, progress, hashing, downloads), `diag.rs` (logs), `i18n.rs`.
- `tools/build/` - build and publish toolkit; read `tools/build/AGENT.md` before
  touching it.
- `standards/plane.md` - Plane conventions for this repo.

## Commands

```bash
bun install                      # once
bun run dev                      # vite on :1420
bun tauri dev                    # desktop app with hot reload
bun run type-check               # paraglide + tsc --noEmit
bun run build                    # paraglide + vite build
bun run gen:openapi              # regenerate src/shared/gen/schema.ts from the API
bun run test:ui                  # Playwright layout smoke (IPC + API mocked)
cargo check --manifest-path src-tauri/Cargo.toml
bun tools/build --target macos --dry-run
bun tools/build --target windows --publish --channel prod   # only on request
```

`bun run type-check` needs the paraglide output: run `bun run i18n` after any
change in `messages/`, otherwise `tsc` fails on missing `m.*` keys.

## Conventions

- **Payload types:** generated from the API OpenAPI schema in
  `src/shared/gen/schema.ts`; use the typed `api()` client and the
  `ApiData`/`ApiListItem` helpers from `src/shared/api/types.ts` instead of
  hand-written response types. Regenerate with `bun run gen:openapi`.
- **Async side effects:** put `onFulfill`/`onReject` into the action options
  instead of a separate `.onFulfill.onCall` subscriber. Keep an external
  subscriber only for cross-model wiring that would create an import cycle
  (e.g. `$serverStatus` → `$pack` in `app.model.ts`).
- **Reactivity:** Reatom atoms/actions with explicit names; a component keeps its
  state in a sibling `*.model.ts`, exported as `$name`. Async work uses
  `reatomAsync` with `withStatusesAtom`/`withErrorAtom`; UI reads them through the
  Solid bindings already in use.
- **Styling:** UnoCSS (`presetWind4`) with theme colors from CSS variables; reuse
  `src/shared/ui` before writing new markup.
- **Rust commands** are `#[tauri::command]` and must be registered in the
  `invoke_handler` list in `src-tauri/src/lib.rs`. They return `Result<_, String>`
  with a message the UI can show as is.
- **HTTP** goes through `common::http_get`/`common::api_base`; never inline an API
  URL in Rust or UI - use the env variables.
- **Code style:** two-space indentation in both TypeScript and Rust
  (`.rustfmt.toml`); no formatter/linter is configured, so keep diffs minimal and
  match the surrounding file.
- **Windows/process rules:** a closed window only hides the launcher (tray keeps
  running), one launcher instance per machine, the game must survive the launcher
  closing.

## Launcher flow (short)

1. `auth_login` stores the token in the OS keyring, `auth_validate` restores it;
   without a session the UI lands on `/auth`.
2. `play_action` resolves the server's client runtime from `/server/catalog`
   (`runtimes/<minecraft>-<loader>-<loaderVersion>-java<major>/`; assets and
   libraries stay shared), installs it, then requests a join ticket
   (`POST /launcher/session/ticket`) and a game session.
3. The game gets `-Dlauncher.version` / `-Dlauncher.build`, the real
   `--uuid`/`--accessToken`, `authlib-injector` and a hosts file that pins the API
   host (`jdk.net.hosts.file` replaces the system hosts file entirely, so every
   needed host has to be listed).
4. `game_status`/`kill_game`/`cancel_play` drive the play button and the tray.

## Gotchas

- The `tauri` crate is pinned to `=2.10.3` because `@tauri-apps/api` and the CLI
  must match; do not bump one side alone.
- macOS and Windows bundles only build on their own OS; there is no cross-building.
- Public releases are Windows-only (CI builds on `windows-latest`); macOS builds are local/dev only.
- Release notes and `latest.json` come from the build toolkit - never hand-edit
  files under the artifacts bucket.
- Launcher downloads resolve through `/launcher/*` from the release manifest; a
  stale manifest makes the UI look broken while the API is fine.
