import { action, atom, type Ctx } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { $news } from "../../news/models/news.model";
import { $game, $playTarget, $serverStatus } from "../../main/models/main.model";
import { $pack } from "../../pack/models/pack.model";
import { getVersion } from '@tauri-apps/api/app';
import { $appearance, type BackgroundImage } from "../../appearance/models/appearance.model";
import { injectCtx, ROUTES } from "../../../../router";
import { invoke } from "@tauri-apps/api/core";
import { $settings } from "../../settings/models/settings.model";
import { m } from "../../../../paraglide/messages";
import { toast } from "solid-sonner";
import { $auth, hasStoredSession } from "../../auth/models/auth.model";

$playTarget.onChange((ctx, target) => {
  if (!target) return
  $pack.check(ctx)
})

let disconnectLogger: (() => void) | null = null

function applyDebugMode(ctx: Ctx, enabled: boolean) {
  if (enabled) {
    if (disconnectLogger) return

    import("@reatom/logger")
      .then(({ connectLogger }) => {
        if (!ctx.get($settings.debug)) return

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
    }, `${name}.initFirstQueries`),
    init: action((ctx) => {
      $app.initAppInfo(ctx)
      applyDebugMode(ctx, ctx.get($settings.debug))

      $game.listen(ctx)
      $game.refresh(ctx).then((pid) => {
        if (pid) toast.info(m.toast_game_running())
      })

      const startPath = window.location.pathname === '/news' ? '/news' : '/'

      const ready = (path: string) => {
        window.history.replaceState({}, '', path)
        $authReady(ctx, true)
      }

      const fallback = () => {
        if (hasStoredSession()) {
          ready(startPath)
          $app.initFirstQueries(ctx)
          return
        }

        ready('/auth')
      }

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

      let bgimg: BackgroundImage | null = null
      try {
        bgimg = await invoke<BackgroundImage | null>("settings_bgimg_get")
      } catch {
        toast.error(m.toast_background_failed())
      }

      if (bgimg) $appearance.bgImg(ctx, bgimg)
    }, `${name}.initAppInfo`)
  }))
)

export const $authReady = atom(false, "authReady")

export const $appState = atom(null, "appState").pipe(
  withAssign((_, name) => ({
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
