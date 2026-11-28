import { reatomAsync, withCache, withDataAtom, withErrorAtom, withStatusesAtom } from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { api } from "../lib/client"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { $appearance } from "./appearance.model"
import { clearSession } from "./auth.model"
import { m } from "../../paraglide/messages"

export const $settings = atom(null, "settings").pipe(
  withAssign((_, name) => ({
    isOpen: atom(false, `${name}.isOpen`),
    debug: atom(localStorage.getItem("debug-mode") === "1", `${name}.debug`),
    logout: reatomAsync(async (ctx) => {
      await invoke("auth_logout").catch(() => undefined)

      // Clear the stored session, then reload into the auth route.
      clearSession()
      window.history.replaceState({}, "", "/auth")
      window.location.reload()

      $settings.isOpen(ctx, false)
    }).pipe(withStatusesAtom()),
    gameDir: atom("", `${name}.gameDir`),
    javaPath: atom("", `${name}.javaPath`),
    javaFetch: reatomAsync(async (ctx) => {
      const path = await ctx.schedule(() => invoke<string>("settings_java_get"))
      $settings.javaPath(ctx, path)
      return path
    }, `${name}.javaFetch`).pipe(withStatusesAtom()),
    javaSet: reatomAsync(async (ctx, path: string) => {
      const resolved = await ctx.schedule(() =>
        invoke<string>("settings_java_set", { path })
      )

      $settings.javaPath(ctx, resolved)
      toast.success(m.toast_java_saved({ path: resolved }))
      return resolved
    }, {
      name: `${name}.javaSet`,
      onReject: (_ctx, e) => {
        toast.error(m.toast_java_error({ error: String(e) }))
      },
    }).pipe(withStatusesAtom(), withErrorAtom()),
    gameDirFetch: reatomAsync(async (ctx) => {
      const path = await ctx.schedule(() => invoke<string>("settings_game_dir"))
      $settings.gameDir(ctx, path)
      return path
    }, `${name}.gameDirFetch`).pipe(withStatusesAtom()),
    gameDirSet: reatomAsync(async (ctx, path: string) => {
      const resolved = await ctx.schedule(() =>
        invoke<string>("settings_game_dir_set", { path })
      )

      $settings.gameDir(ctx, resolved)
      toast.success(m.toast_game_dir_saved({ path: resolved }))
      return resolved
    }, {
      name: `${name}.gameDirSet`,
      onReject: (_ctx, e) => {
        toast.error(m.toast_game_dir_error({ error: String(e) }))
      },
    }).pipe(withStatusesAtom(), withErrorAtom()),
    gameDirOpen: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("settings_game_dir_open"))
    }, {
      name: `${name}.gameDirOpen`,
      onReject: (_ctx, e) => {
        toast.error(m.toast_folder_open_error({ error: String(e) }))
      },
    }).pipe(withStatusesAtom(), withErrorAtom()),
    ram: atom((() => {
      const stored = Number.parseInt(localStorage.getItem("settings-ram") ?? "", 10)
      return Number.isNaN(stored) ? 4096 : stored
    })(), `${name}.ram`),
    background: atom(null, `${name}.background`).pipe(
      withAssign((_, name) => ({
        fetch: reatomAsync(async (ctx) => {
          const { data, response } = await ctx.schedule(() => api().GET("/app/library"))
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return data?.data ?? { list: [] }
        }).pipe(
          withDataAtom([], (_, data) => data.list),
          withCache({ swr: false })
        ),
        select: reatomAsync(async (ctx, id: number) => {
          const target = ctx.get($settings.background.fetch.dataAtom)
            .find(d => d.id === id)
          if (!target) return;

          await invoke("settings_bgimg_set", { id: target.id, url: target.url })
          $appearance.bgImg(ctx, { id: target.id, url: target.url })

          $settings.isOpen(ctx, false)
        }, {
          name: `${name}.select`,
          onReject: (ctx, e) => {
            toast.error(String(e))
            $settings.isOpen(ctx, false)
          },
        }).pipe(
          withStatusesAtom(),
          withErrorAtom()
        )
      }))
    )
  }))
)

$settings.debug.onChange((_ctx, value) => {
  localStorage.setItem("debug-mode", value ? "1" : "0")
})

$settings.ram.onChange((_ctx, value) => {
  localStorage.setItem("settings-ram", String(value))
})

$settings.isOpen.onChange((ctx, res) => {
  if (res) {
    $settings.background.fetch(ctx)
    $settings.gameDirFetch(ctx)
    $settings.javaFetch(ctx)
  }
})

const app = getCurrentWindow();

export const SYSTEM_ACTIONS = [
  { label: "—", event: () => app.minimize() },
  { label: "✕", event: () => app.close() }
]