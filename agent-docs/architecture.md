# Architecture

Biomebay desktop client: a Tauri 2 shell around a Solid + Reatom + UnoCSS UI, with the
Rust side owning auth, downloads, pack sync and the game process.

## Layout

- `src/shared/components/<domain>/` - one folder per domain (`app`, `auth`, `main`,
  `news`, `pack`, `settings`, `appearance`, `update`, ...): UI lives in
  `components/*.tsx`, Reatom state in `models/*.model.ts`.
  `settings/components/settings.tsx` and `settings/models/settings.model.ts` are
  the reference pair.
- `src/router.tsx` - the `ROUTES` table with `metadata` (origin/title).
- `src/shared/ui/` - primitives: button, drawer, text-field, message, loader, ...
- `src/shared/lib/` - `client.ts` (OpenAPI fetch client + offline/401 handling),
  `events.ts` (Tauri listener cleanup), `cn.ts`, `format.ts`, `utils.ts`.
- `src/shared/const/` - static asset URLs.
- `src-tauri/src/` - `commands/` (play, install, catalog, disk, prefetch),
  `auth.rs`, `pack.rs`, `mojang.rs`, `runtime.rs`, `java.rs`, `settings.rs`,
  `update.rs`, `common/`, `diag.rs`, `i18n.rs`.
- `tools/build/` - build and publish toolkit; read [build.md](build.md) before
  touching it.
- [plane.md](plane.md) - Plane conventions for this repo.

## Launcher flow (short)

1. `auth_login`/`auth_validate` keep the session token in the OS keyring; without
   a session the UI lands on `/auth`.
2. `play_action` resolves the server runtime, installs its client/content/assets
   and downloads the JRE matching the runtime's Java major.
3. The launch exchanges the launcher session for a join ticket and a Yggdrasil
   game token, then starts the game with `authlib-injector` and a per-server hosts
   file.
4. Rust owns the game process (`game_status`/`kill_game`/`cancel_play`); the UI
   mirrors it through Tauri events.
