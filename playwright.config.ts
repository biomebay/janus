import { defineConfig } from '@playwright/test'

/**
 * Layout smoke tests: the spec stubs Tauri IPC and the API, then runs the Vite
 * dev server in a browser to catch squeezed lists and off-screen controls.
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
