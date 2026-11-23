import { defineConfig } from '@playwright/test'

/**
 * Layout smoke tests for the launcher UI.
 *
 * The app is a Tauri webview, so the spec stubs the IPC bridge and the API and
 * runs the ordinary Vite dev server in a browser. That is enough to catch the
 * layout regressions the app cannot show in a unit test: a squeezed server
 * list, off-screen window controls or a header that stops being full width.
 */
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:1420',
    viewport: { width: 1200, height: 640 },
    locale: 'ru-RU',
  },
  webServer: {
    command: 'bun run dev',
    url: 'http://127.0.0.1:1420',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      VITE_API_URL: 'https://api.fasberry.fun',
      VITE_APP_URL: 'https://app.fasberry.fun',
      VITE_VOLUME_URL: 'https://volume.fasberry.fun',
    },
  },
})
