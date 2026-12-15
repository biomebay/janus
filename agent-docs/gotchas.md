# Gotchas

- The `tauri` crate is pinned to `=2.10.3` because `@tauri-apps/api` and the CLI
  must match; do not bump one side alone.
- Bundles build only on their own OS; public releases are Windows-only (CI builds
  on `windows-latest`), macOS builds are local/dev only.
- Local Windows MSI dev builds need a numeric `--version` (for example
  `--version 0.4.11`); WiX rejects textual prerelease suffixes.
- Launcher downloads resolve through `/launcher/*` from the release manifest; a
  stale manifest makes the UI look broken while the API is fine.
