# Commands

```bash
bun install                      # once
bun run dev                      # vite on :1420
bun tauri dev                    # desktop app with hot reload
bun run type-check               # paraglide + tsc --noEmit
bun run build                    # paraglide + vite build
bun run gen:openapi              # regenerate schema.ts (only paths used by the app)
bun run test:ui                  # Playwright layout smoke (IPC + API mocked)
cargo check --manifest-path src-tauri/Cargo.toml
```

`type-check` and `build` run `bun run i18n` themselves. Run `bun run i18n` alone
only when you need fresh paraglide output without a full check.

For schema scoping, pass `OPENAPI_SCOPE` to `gen:openapi` as a comma-separated
list of exact paths or prefixes ending with `/` (defaults to `APP_PATHS` in
`scripts/openapi.ts`).
