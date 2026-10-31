import { action, atom } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { $news } from "./components/news.model";
import { $playTarget, $serverStatus } from "./components/main.model";
import { $pack } from "./components/pack.model";
import { getVersion } from '@tauri-apps/api/app';
import { $appearance, type BackgroundImage } from "./components/appearance.model";
import { injectCtx, ROUTES } from "../router";
import { invoke } from "@tauri-apps/api/core";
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

export const globalState = atom(null, "globalState").pipe(
  withAssign((_, name) => ({
    isInited: atom(false, `${name}.globalState`),
  }))
)

export const app = atom(null, "app").pipe(
  withAssign((_, name) => ({
    initFirstQueries: action((ctx) => {
      $serverStatus.fetch(ctx)
      $news.fetch(ctx)
      $pack.check(ctx)
    }, `${name}.app`),
    init: action((ctx) => {
      app.initAppInfo(ctx)

      // The game outlives the launcher, so pick up its state on every start.
      $game.listen(ctx)
      $game.refresh(ctx).then((pid) => {
        if (pid) toast.info("Игра уже запущена")
      })

      const fallback = () => {
        if (localStorage.getItem("isAuthed")) {
          app.initFirstQueries(ctx)
          return
        }

        $authReady(ctx, true)
        window.history.replaceState({}, '', '/auth');
      }

      // The token lives in the OS keychain; the API decides whether it is still valid.
      $auth.basic.restore(ctx)
        .then((session) => {
          if (session) {
            $authReady(ctx, true)
            app.initFirstQueries(ctx)
            return
          }
          fallback()
        })
        .catch(fallback)
    }),
    initAppInfo: action(async (ctx) => {
      const version = await getVersion()
        .catch(() => toast.error("Не удалось получить версию"))
      appState.version(ctx, String(version))

      const bgimg = await invoke<BackgroundImage | null>("settings_bgimg_get")
        .catch(() => toast.error("Не удалось получить изображение"))

      if (bgimg) $appearance.bgImg(ctx, bgimg as BackgroundImage)
    })
  }))
)

export const $authReady = atom(false, "authReady")

export const appState = atom(null, "appState").pipe(
  withAssign((_, name) => ({
    authReady: $authReady,
    version: atom<string>("", `${name}.version`),
    isLoading: atom((ctx) => {
      const isInited = ctx.spy(globalState.isInited);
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