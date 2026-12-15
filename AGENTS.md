# AGENTS.md - working in janus

Biomebay desktop client: a Tauri 2 shell around a Solid + Reatom + UnoCSS UI, with the
Rust side owning auth, downloads, pack sync and the game process.

Detailed references live in `agent-docs/`; open only the file matching the task
(index: `agent-docs/README.md`).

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
  `public/sprites/`, `dist/`, `src-tauri/target/`, `src-tauri/gen/`.
- **Every user-facing string exists in `ru` and `en`.** The frontend uses
  paraglide (`messages/*.json`), Rust uses `crate::tr!("ru", "en")`. No hardcoded
  text in components or commands.
- **Secrets stay out of the repo.** Public endpoint defaults live in
  `vite.config.ts`; `.env` is gitignored.
- **Before Plane work read `agent-docs/plane.md`; before touching `tools/build`
  or CI read `agent-docs/build.md`.**

## Reference map

| File | Read when |
| --- | --- |
| [agent-docs/architecture.md](agent-docs/architecture.md) | navigating domains, Rust modules or the launcher flow |
| [agent-docs/conventions.md](agent-docs/conventions.md) | writing TS/Solid/Reatom/Rust code or API calls |
| [agent-docs/commands.md](agent-docs/commands.md) | running dev/build/tests or regenerating schema/i18n |
| [agent-docs/gotchas.md](agent-docs/gotchas.md) | touching Tauri deps, platform bundles or releases |
| [agent-docs/build.md](agent-docs/build.md) | editing `tools/build`, CI or publishing |
| [agent-docs/plane.md](agent-docs/plane.md) | creating or updating Plane issues |
