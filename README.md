# ![Project Banner](/.github/assets/cover-image.png)

[![Issues](https://img.shields.io/github/issues/biomebay/janus?color=c78aff&label=issues&style=for-the-badge)](https://github.com/biomebay/janus/issues)
![Pull Requests](https://img.shields.io/github/issues-pr-raw/biomebay/janus?color=c78aff&label=PRs&style=for-the-badge)
![Contributors](https://img.shields.io/github/contributors/biomebay/janus?color=c78aff&label=contributors&style=for-the-badge)
![Lines of code](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/biomebay/janus/badges/lines.json&style=for-the-badge)
![Commit Activity](https://img.shields.io/github/commit-activity/m/biomebay/janus?color=c78aff&label=commits&style=for-the-badge)
![Last Commit](https://img.shields.io/github/last-commit/biomebay/janus?color=c78aff&label=last%20commit&style=for-the-badge)
![Release](https://img.shields.io/github/v/release/biomebay/janus?color=c78aff&label=release&style=for-the-badge)

---

## Biomebay

Welcome to Biomebay, the desktop client for the Biomebay Minecraft
platform. A Tauri 2 shell around a Solid UI, with the Rust side owning
authentication, downloads, pack sync and the game process.

| Home | Settings |
| --- | --- |
| ![](/.github/assets/preview-main.webp) | ![](/.github/assets/preview-settings.webp) |

![](/.github/assets/preview-auth.webp)

## Features

- **Per-server client runtimes** - every server declares its Minecraft version,
  loader and Java major; the launcher installs only the runtime the selected
  server needs, while assets and libraries stay shared.
- **Content and resource packs** - mods, configs and the server pack are synced
  from the content manifest, verified by hash and scoped per client version.
- **Account without a password in the game** - the launcher session becomes a
  one-time join ticket and a Yggdrasil token, and `authlib-injector` rewrites
  the session server calls to the Biomebay API.
- **Self-update** - signed artifacts from the release channel, with the launcher
  restarting on its own.
- **Desktop behaviour** - tray icon, one instance per machine, and the game
  keeps running when the launcher window is closed.
- **Russian and English** UI.

## Stack

| Layer | What |
| --- | --- |
| Shell | Tauri 2 (Rust), `tauri-plugin-updater`, `single-instance`, `keyring` |
| UI | Solid, Reatom, UnoCSS, Kobalte/Corvu primitives |
| Tooling | Bun, Vite, Paraglide (i18n), Playwright (layout smoke) |

## Layout

| Path | Contents |
| --- | --- |
| `src/shared/components/<domain>` | feature components (`components/*.tsx`) and Reatom models (`models/*.model.ts`): app, auth, main, news, pack, settings, appearance, update |
| `src/shared/ui` | primitives: button, drawer, slider, text field |
| `src-tauri/src` | `commands`, `auth`, `pack`, `runtime`, `java`, `mojang`, `update` |
| `tools/build` | build and publish toolkit |
| `agent-docs` | agent reference notes linked from `AGENTS.md` |
| `e2e` | Playwright layout smoke tests |

## Development

```bash
bun install
bun run dev                      # vite on :1420
bun tauri dev                    # desktop app with hot reload
bun run type-check               # paraglide + tsc
bun run gen:openapi              # regenerate the used API schema paths
bun run test:ui                  # layout smoke (IPC and API mocked)
bunx playwright install chromium # once, before the first smoke run
bun run build                    # production bundle
cargo check --manifest-path src-tauri/Cargo.toml
```

Public endpoints are defaults in `vite.config.ts`; `.env` is local and gitignored.

## Build and release

The version comes from the git tag (`v0.4.1` -> `0.4.1`); never edit it by hand.

```bash
bun tools/build --target macos --dry-run
bun tools/build --target windows --publish --channel prod
```

Bundles build only on their own OS; public releases are Windows-only. See
`tools/build/README.md` for channels, signing, publishing and CI details.

## Links

- Landing - [fasberry.fun](https://fasberry.fun)
- Web app - [app.fasberry.fun](https://app.fasberry.fun)
- API - [api.fasberry.fun](https://api.fasberry.fun)
