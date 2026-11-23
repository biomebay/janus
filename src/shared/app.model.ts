import { action, atom, type Ctx } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { $news } from "./components/news.model";
import { $playTarget, $prefetch, $serverStatus } from "./components/main.model";
import { $pack } from "./components/pack.model";
import { getVersion } from '@tauri-apps/api/app';
import { $appearance, type BackgroundImage } from "./components/appearance.model";
import { injectCtx, ROUTES } from "../router";
import { invoke } from "@tauri-apps/api/core";
import { $settings } from "./components/settings.model";
import { m } from "../paraglide/messages";
import { toast } from "solid-sonner";
import { $auth } from "./components/auth.model";
import { $game } from "./components/main.model";

// The pack chip follows the selected server, so it is re-checked when the
// target changes instead of on every status poll.
let lastPackTarget: string | null = null

$serverStatus.fetch.onFulfill.onCall((ctx) => {
  const target = ctx.get($playTarget)

  if (target === lastPackTarget) return

  lastPackTarget = target
  $pack.check(ctx)
})

// Debug mode logs every reatom change to the console; the flag comes from the
// API session or the local toggle in settings.
let disconnectLogger: (() => void) | null = null

function applyDebugMode(ctx: Ctx, enabled: boolean) {
  if (enabled) {
    if (disconnectLogger) return

    import("@reatom/logger")
      .then(({ connectLogger }) => {
        if (!disconnectLogger) {
          disconnectLogger = connectLogger(ctx)
        }
      })
      .catch(() => undefined)
  } else if (disconnectLogger) {
    disconnectLogger()
    disconnectLogger = null
  }
}

$settings.debug.onChange((ctx, enabled) => applyDebugMode(ctx, enabled))

export const $globalState = atom(null, "globalState").pipe(
  withAssign((_, name) => ({
    isInited: atom(false, `${name}.isInited`),
  }))
)

export const $app = atom(null, "app").pipe(
  withAssign((_, name) => ({
    initFirstQueries: action((ctx) => {
      $serverStatus.fetch(ctx)
      $news.fetch(ctx)
      $pack.check(ctx)
      // Warm the default server so the first Play click does not wait for a
      // cold client install.
      $prefetch.start(ctx)
    }, `${name}.initFirstQueries`),
    init: action((ctx) => {
      $app.initAppInfo(ctx)
      applyDebugMode(ctx, ctx.get($settings.debug))

      // The game outlives the launcher, so pick up its state on every start.
      $game.listen(ctx)
      $game.refresh(ctx).then((pid) => {
        if (pid) toast.info(m.toast_game_running())
      })

      // The route is set before the ready flag: flipping ready re-renders the
      // router synchronously, and doing it the other way round shows the main
      // screen for a frame on the first launch.
      // A deep link (`/news`) must survive the session restore; the launcher
      // only has the main screen and news, so anything else lands on `/`.
      const startPath = window.location.pathname === '/news' ? '/news' : '/'

      const ready = (path: string) => {
        window.history.replaceState({}, '', path)
        $authReady(ctx, true)
      }

      const fallback = () => {
        if (localStorage.getItem("isAuthed")) {
          ready(startPath)
          $app.initFirstQueries(ctx)
          return
        }

        ready('/auth')
      }

      // The token lives in the OS keychain; the API decides whether it is still valid.
      $auth.basic.restore(ctx)
        .then((session) => {
          if (session?.debug) $settings.debug(ctx, true)

          if (session) {
            ready(startPath)
            $app.initFirstQueries(ctx)
            return
          }
          fallback()
        })
        .catch(fallback)
    }),
    initAppInfo: action(async (ctx) => {
      const buildVersion = import.meta.env.VITE_BUILD_VERSION
      const version = buildVersion ?? await getVersion()
        .catch(() => {
          toast.error(m.toast_version_failed())
          return ""
        })

      $appState.version(ctx, String(version))
      $appState.channel(ctx, import.meta.env.VITE_BUILD_CHANNEL ?? "dev")

      const bgimg = await invoke<BackgroundImage | null>("settings_bgimg_get")
        .catch(() => toast.error(m.toast_background_failed()))

      if (bgimg) $appearance.bgImg(ctx, bgimg as BackgroundImage)
    }, `${name}.initAppInfo`)
  }))
)

export const $authReady = atom(false, "authReady")

export const $appState = atom(null, "appState").pipe(
  withAssign((_, name) => ({
    // authReady: $authReady, // unused alias
    version: atom<string>("", `${name}.version`),
    channel: atom<string>("", `${name}.channel`),
    isLoading: atom((ctx) => {
      const isInited = ctx.spy($globalState.isInited);
      // Only the very first fetch may cover the UI: background refreshes (focus,
      // 60s poll) must not flip the whole launcher into a loading state.
      const isFirstLoad =
        ctx.spy($news.fetch.statusesAtom).isFirstPending ||
        ctx.spy($serverStatus.fetch.statusesAtom).isFirstPending;

      return !isInited || !ctx.spy($authReady) || isFirstLoad;
    }, `${name}.isLoading`),
    routes: atom((ctx) => injectCtx(ctx, ROUTES), `${name}.routes`),
  }))
)
