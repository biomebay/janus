import { reatomAsync, withCache, withDataAtom, withErrorAtom, withStatusesAtom } from "@reatom/async"
import { action, atom, Ctx } from "@reatom/core"
import { withReset } from "@reatom/lens"
import { withAssign } from "@reatom/primitives"
import { client } from "../lib/client"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { $appearance } from "./appearance.model"
import { clearSession } from "./auth.model"
import { m } from "../../paraglide/messages"

export const SYSTEM_EVENTS = [
  { label: m.settings_logout(), event: (ctx: Ctx) => $settings.logout(ctx) },
]

type LibraryBackgrounds = {
  list: Array<{
    url: string, title: string, created_at: string, id: number
  }>
}

export const $settings = atom(null, "settings").pipe(
  withAssign((_, name) => ({
    isOpen: atom(false, `${name}.isOpen`),
    /** `root` is the category list; every other value is a nested page. */
    page: atom<"root" | "password">("root", `${name}.page`).pipe(withReset()),
    debug: atom(localStorage.getItem("debug-mode") === "1", `${name}.debug`),
    logout: reatomAsync(async (ctx) => {
      await invoke("auth_logout").catch(() => undefined)

      localStorage.removeItem("isAuthed")
      localStorage.removeItem("nickname")

      // Drop in-memory auth state so nothing from the previous session leaks
      // into the auth screen, then reload into the auth route.
      clearSession()
      window.history.replaceState({}, "", "/auth")
      window.location.reload()

      $settings.isOpen(ctx, false)
    }).pipe(withStatusesAtom()),
    changePassword: reatomAsync(async (ctx, pd: { currentPass: string, newPass: string }) => {
      await ctx.schedule(() => invoke("auth_change_password", pd))
    }, `${name}.changePassword`).pipe(withStatusesAtom(), withErrorAtom()),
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
    }, `${name}.javaSet`).pipe(withStatusesAtom(), withErrorAtom()),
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
    }, `${name}.gameDirSet`).pipe(withStatusesAtom(), withErrorAtom()),
    gameDirOpen: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("settings_game_dir_open"))
    }, `${name}.gameDirOpen`).pipe(withStatusesAtom(), withErrorAtom()),
    ram: atom((() => {
      const stored = Number.parseInt(localStorage.getItem("settings-ram") ?? "", 10)
      return Number.isNaN(stored) ? 4096 : stored
    })(), `${name}.ram`),
    background: atom(null, `${name}.background`).pipe(
      withAssign((_, name) => ({
        fetch: reatomAsync(async (ctx) => {
          const res = await ctx.schedule(() => client("app/library").json<WrapRes<LibraryBackgrounds>>())
          if ("error" in res) throw new Error(res.error)
          return res.data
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
        }, `${name}.select`).pipe(
          withStatusesAtom(),
          withErrorAtom()
        )
      }))
    )
  }))
)

export const openSettingsPage = action(
  (ctx, page: "root" | "password") => $settings.page(ctx, page),
  "openSettingsPage",
)

$settings.debug.onChange((_ctx, value) => {
  localStorage.setItem("debug-mode", value ? "1" : "0")
})

$settings.ram.onChange((_ctx, value) => {
  localStorage.setItem("settings-ram", String(value))
})

$settings.background.select.onReject.onCall((ctx, e) => {
  toast.error(String(e))
  $settings.isOpen(ctx, false)
})

$settings.javaSet.onReject.onCall((_ctx, e) => {
  toast.error(m.toast_java_error({ error: String(e) }))
})

$settings.gameDirSet.onReject.onCall((_ctx, e) => {
  toast.error(m.toast_game_dir_error({ error: String(e) }))
})

$settings.gameDirOpen.onReject.onCall((_ctx, e) => {
  toast.error(m.toast_folder_open_error({ error: String(e) }))
})

$settings.page.onChange((ctx, value) => {
  // Leaving a nested page must drop a half-filled password form.
  if (value === "root") $settings.changePassword.errorAtom.reset(ctx)
})

$settings.isOpen.onChange((ctx, res) => {
  if (!res) $settings.page.reset(ctx)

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