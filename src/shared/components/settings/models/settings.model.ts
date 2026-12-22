import {
  reatomAsync,
  withCache, withDataAtom, withErrorAtom, withStatusesAtom
} from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { api } from "../../../lib/client"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { $appearance, type BackgroundImage } from "../../appearance/models/appearance.model"
import { clearSession, redirectToAuth } from "../../auth/models/auth.model"
import { m } from "../../../../paraglide/messages"

function readStoredRam() {
  const stored = Number.parseInt(localStorage.getItem("settings-ram") ?? "", 10)
  return Number.isNaN(stored) ? 4096 : stored
}

export const $settings = atom(null, "settings").pipe(
  withAssign((_, name) => ({
    isOpen: atom(false, `${name}.isOpen`),
    debug: atom(localStorage.getItem("debug-mode") === "1", `${name}.debug`),
    logout: reatomAsync(async (ctx) => {
      await invoke("auth_logout").catch(() => undefined)

      clearSession()
      $settings.isOpen(ctx, false)
      redirectToAuth()
    }).pipe(
      withStatusesAtom()
    ),
    gameDir: atom("", `${name}.gameDir`),
    systemMemory: atom(0, `${name}.systemMemory`),
    systemMemoryFetch: reatomAsync(async (ctx) => {
      const mb = await ctx.schedule(() => invoke<number>("system_memory_mb"))
      $settings.systemMemory(ctx, mb)
      return mb
    }, `${name}.systemMemoryFetch`).pipe(
      withStatusesAtom()
    ),
    gameDirFetch: reatomAsync(async (ctx) => {
      const path = await ctx.schedule(() => invoke<string>("settings_game_dir"))
      $settings.gameDir(ctx, path)
      return path
    }, `${name}.gameDirFetch`).pipe(
      withStatusesAtom()
    ),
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
    }).pipe(
      withStatusesAtom(),
      withErrorAtom()
    ),
    gameDirOpen: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("settings_game_dir_open"))
    }, {
      name: `${name}.gameDirOpen`,
      onReject: (_ctx, e) => {
        toast.error(m.toast_folder_open_error({ error: String(e) }))
      },
    }).pipe(
      withStatusesAtom(),
      withErrorAtom()
    ),
    ram: atom(readStoredRam(), `${name}.ram`),
    background: atom(null, `${name}.background`).pipe(
      withAssign((_, name) => ({
        fetch: reatomAsync(async (ctx) => {
          const { data, response } = await ctx.schedule(() => api().GET("/app/library"))
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return data?.data ?? { list: [] }
        }).pipe(
          withDataAtom([], (_, data) => data.list),
          withCache({
            swr: false
          })
        ),
        select: reatomAsync(async (ctx, id: number) => {
          const target = ctx.get($settings.background.fetch.dataAtom)
            .find(d => d.id === id)
          if (!target) return;

          const cached = await invoke<BackgroundImage>("settings_bgimg_set", {
            id: target.id,
            url: target.url,
          })
          $appearance.bgImg(ctx, cached)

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
    $settings.systemMemoryFetch(ctx)
  }
})