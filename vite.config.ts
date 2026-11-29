import { defineConfig, type UserConfig } from "vite";
import UnoCSS from 'unocss/vite'
import svg from '@neodx/svg/vite';
import solidPlugin from 'vite-plugin-solid';
import devtools from 'solid-devtools/vite';
import { analyzer } from 'vite-bundle-analyzer'
import { paraglideVitePlugin } from "@inlang/paraglide-js"

const host = process.env.TAURI_DEV_HOST;

// Public endpoints of the reference deployment; override per build with the
// matching VITE_* variable (or a local, gitignored .env). Keeping them here
// means a fresh checkout and CI both build without a committed env file.
const PUBLIC_DEFAULTS = {
  VITE_API_URL: "https://api.fasberry.fun",
  VITE_VOLUME_URL: "https://volume.fasberry.fun",
  VITE_APP_URL: "https://app.fasberry.fun",
} as const;

for (const [key, value] of Object.entries(PUBLIC_DEFAULTS)) {
  process.env[key] ??= value;
}

const CHUNK_MAP: Record<string, string[]> = {
  'framework': ['solid-js', '@solidjs'],
  'reatom': ['@reatom'],
  'ui-core': ['corvu', 'tailwind-variants', 'cnfast', 'kobalte'],
  'tauri': ['@tauri-apps']
};

export default defineConfig(async (): Promise<UserConfig> => ({
  plugins: [
    paraglideVitePlugin({
      project: "./project.inlang",
      outdir: "./src/paraglide",
      // Desktop app: persisted choice, then the OS/browser language
      // (navigator.languages, the client-side equivalent of Accept-Language),
      // then Russian as the base locale.
      strategy: ["localStorage", "preferredLanguage", "baseLocale"],
      emitTsDeclarations: true,
    }),
    solidPlugin(),
    UnoCSS(),
    devtools(), 
    svg({
      inputRoot: 'src/assets/svg',
      output: 'public/sprites',
      fileName: '{name}.{hash:8}.svg',
      metadata: 'src/shared/sprite.gen.ts',
      resetColors: false
    }),
    analyzer({ enabled: false, openAnalyzer: true })
  ],
  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // Env variables starting with the item of `envPrefix` will be exposed in tauri's source code through `import.meta.env`.
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    // TAURI_DEV_HOST = address advertised to remote dev clients (HMR + ws);
    // the server itself must bind inside the VM, so always 0.0.0.0 there.
    host: host ? "0.0.0.0" : false,
    // accept the remote launcher (or webview) coming from the LAN in dev mode
    allowedHosts: host ? true : undefined,
    hmr: host
      ? {
        protocol: "ws",
        host,
        port: 1421,
      }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    target: "esnext",
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          for (const [chunkName, packages] of Object.entries(CHUNK_MAP)) {
            if (packages.some(pkg => id.includes(pkg))) return chunkName;
          }
          return 'vendor';
        }
      }
    }
  },
  resolve: {
    alias: {
      'tailwind-variants': 'tailwind-variants/lite',
    }
  },
}));
