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

## Game data layout

- `shared/` holds immutable, reusable data: Mojang `assets`, `libraries`,
  `runtimes` keyed by runtime descriptor, `java` JREs by major, and base
  `content` cached once per Minecraft version.
- `servers/<id>/game/` is the game's working directory (`--gameDir`): per-server
  `options.txt`, `config/`, `mods/`, `resourcepacks/`, `saves/`, `logs/`.
- `servers/<id>/state/` holds launcher metadata (`content.state.json`,
  `pack.meta.*`, `server.json`). Global launcher caches/logs live in `state/` and
  `logs/` at the root.
- Legacy flat installs are migrated automatically once: immutable dirs move to
  `shared/`; server-specific mods/packs/content are distributed by id; old
  `options.txt`/`config`/`saves` go to the last-used (or catalog default) server;
  old state files are converted to `servers/<id>/state/`.

## Launcher flow (short)

1. `auth_login`/`auth_validate` keep the session token in the OS keyring; without
   a session the UI lands on `/auth`.
   `auth_qr_start`/`auth_qr_poll`/`auth_qr_cancel` implement QR login: the
   launcher shows the QR returned by `POST /auth/client/qr/generate`, polls
   `/auth/client/qr/status`, and once a logged-in web session confirms the token
   in atlas `/qr?token=...` claims a launcher session from
   `/auth/client/qr/claim` and enrolls the device.
2. `play_action` resolves the server runtime, installs its client/content/assets
   and downloads the JRE matching the runtime's Java major.
   Maintenance commands: `repair_server` re-hashes content, `rollback_server`
   restores the pre-sync snapshot, and `diagnostics_export` writes a redacted
   zip into `logs/`. Launch failures from `game.log` are classified into
   actionable messages (OOM, Java version, mod conflict, corrupt files, JVM
   arguments, auth/session, crash). Content downloads use resumable `.part`
   files and staged atomic swaps; after a successful sync obsolete files from
   the previous state are removed (still backed up for rollback) and stale
   shared base cache entries are pruned. `packs_get`/`packs_set` list installed
   resource packs and Iris shader packs, toggle user packs without dropping the
   managed server pack, and update `config/iris.properties` for the selected
   shader.
   Per-server profile commands (`profile_get`/`profile_save`/`profile_reset`,
   `profile_open_folder`, `profile_backup_saves`/`profile_restore_saves`) edit
   the managed keys in `servers/<id>/game/options.txt` and zip/restore `saves/`
   under `servers/<id>/state/backups/`. Presets (performance / balanced /
   quality) fill the profile draft, first launch writes balanced defaults when
   `options.txt` is missing, and `servers/<id>/state/profile.json` stores the
   FPS diagnostics toggle passed to the game as `BIOMEBAY_FPS_DIAGNOSTICS=1`.
   Launches add the tuned G1GC runtime flags before the classpath.
   Account security commands (`account_devices`/`account_sessions`) list the
   launcher devices and sessions; approve/revoke/session deletion require a
   short-lived step-up token from `account_reauth` (password + 2FA when enabled)
   sent as `x-biomebay-reauth`.
   The launcher signer also serves `panel` (status + news + account/device for
   the in-game Biomebay menu) and `show_launcher`; game launches set
   `BIOMEBAY_AUTOJOIN=1` and no longer pass `--quickPlayMultiplayer`, so the
   client mod joins with its own ConnectScreen handshake.
   Local mod testing without publishing: set `BIOMEBAY_DEV_CLIENT_MOD` to a
   `biomebay-client-*.jar` file or dist directory; after content sync the
   launcher replaces the manifest client jar in `servers/<id>/game/mods/` and
   validates the minimum client version against the dev jar.
3. The launch exchanges the launcher session for a join ticket and a Yggdrasil
   game token, then starts the game with `authlib-injector` and a per-server hosts
   file.
4. Rust owns the game process (`game_status`/`kill_game`/`cancel_play`); the UI
   mirrors it through Tauri events.
