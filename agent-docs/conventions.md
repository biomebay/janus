# Conventions

- **Payload types:** generated from the API OpenAPI schema in
  `src/shared/gen/schema.ts`; use the typed `api()` client and the
  `ApiData`/`ApiListItem` helpers from `src/shared/api/types.ts` instead of
  hand-written response types. Regenerate with `bun run gen:openapi`; add new
  endpoints to `APP_PATHS` in `scripts/openapi.ts` (or pass a comma-separated
  exact path/prefix list via `OPENAPI_SCOPE`). Unused paths and components are
  filtered out before generation.
- **Async side effects:** put `onFulfill`/`onReject` into the action options
  instead of a separate `.onFulfill.onCall` subscriber. Keep an external
  subscriber only for cross-model wiring that would create an import cycle
  (e.g. `$serverStatus` -> `$pack` in `app/models/app.model.ts`).
- **Reactivity:** Reatom atoms/actions with explicit names; a component keeps its
  state in a sibling `*.model.ts`, exported as `$name`. Async work uses
  `reatomAsync` with `withStatusesAtom`/`withErrorAtom`; UI reads them through the
  Solid bindings already in use.
- **Styling:** UnoCSS (`presetWind4`) with theme colors from CSS variables; reuse
  `src/shared/ui` before writing new markup.
- **Rust commands** are `#[tauri::command]` and must be registered in the
  `invoke_handler` list in `src-tauri/src/lib.rs`. They return `Result<_, String>`
  with a message the UI can show as is.
- **HTTP** goes through `common::http_get`/`common::api_base`/`common::volume_base`;
  never inline an API or volume URL in Rust or UI - use the env variables.
- **Code style:** two-space indentation in both TypeScript and Rust
  (`.rustfmt.toml`); no formatter/linter is configured, so keep diffs minimal and
  match the surrounding file.
- **Windows/process rules:** a closed window only hides the launcher (tray keeps
  running), one launcher instance per machine, the game must survive the launcher
  closing.
