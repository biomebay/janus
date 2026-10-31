/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_VOLUME_URL: string
  readonly VITE_APP_URL: string
  readonly VITE_CLIENT_ID: string
  readonly VITE_BUILD_VERSION?: string
  readonly VITE_BUILD_CHANNEL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}