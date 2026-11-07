import { reatomAsync, withDataAtom, withStatusesAtom } from "@reatom/async"
import { action, atom, batch } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"
import { m } from "../../paraglide/messages"
import { client } from "../lib/client"
import { toast } from "solid-sonner"
import { $settings } from "./settings.model"

/** Rust returns this marker when the player stopped the launch themselves. */
export const CANCEL_MARKER = "__fasberry_cancelled__"

/** Last explicitly selected server, restored on the next launcher start. */
const REMEMBERED_SERVER_KEY = "server"

export const isCancelled = (error: unknown) => String(error).includes(CANCEL_MARKER)

export type ProgressPayload = {
  message: string,
  percentage: number,
  received?: number,
  total?: number,
  bytesPerSecond?: number,
}

export type ServerRuntime = {
  minecraft: string,
  loader: string,
  loaderVersion: string | null,
  javaMajor: number,
}

export type StatusPayload = {
  fullname: string,
  status: string,
  online: number,
  max: number,
  thumbnail: string,
  players: string[],
  available: boolean,
  description?: string,
  // Per-server client runtime from the catalog (MN-173); optional so a cached
  // status snapshot from an older API still parses.
  runtime?: ServerRuntime,
  content?: { pack: string | null },
  default?: boolean,
  clientMod?: "required" | "optional",
}
type Status = {
  proxy: StatusPayload,
  servers: {
    [key: string]: StatusPayload
  }
}

export const $dwnld = atom(null, "dwnld").pipe(
  withAssign((_, name) => ({
    msg: atom<string>(m.toast_download_ready(), `${name}.msg`),
    isActive: atom((ctx) => ctx.spy(startPlay.statusesAtom).isPending, `${name}.isActive`),
    percent: atom(0, `${name}.percent`),
    received: atom<number | null>(null, `${name}.received`),
    total: atom<number | null>(null, `${name}.total`),
    bytesPerSecond: atom<number | null>(null, `${name}.bytesPerSecond`),
    // Set the moment the stop button is pressed, before the backend finishes
    // closing sockets and deleting partial files.
    cancelling: atom(false, `${name}.cancelling`),
  }))
)

export const applyProgress = action((ctx, {
  message, percentage, received, total, bytesPerSecond,
}: ProgressPayload) => {
  $dwnld.msg(ctx, message)
  $dwnld.percent(ctx, percentage)
  $dwnld.received(ctx, received ?? null)
  $dwnld.total(ctx, total ?? null)
  $dwnld.bytesPerSecond(ctx, bytesPerSecond ?? null)

  // The background prefetch reuses the download pipeline; show its real
  // percentage instead of an indefinite spinner.
  if (ctx.get($prefetch.running)) {
    $prefetch.progress(ctx, { message, percentage })
  }
}, "$dwnld.applyProgress")

export type PrefetchState = {
  server: string | null,
  minecraft: string | null,
  running: boolean,
  ready: boolean,
  error: string | null,
}

export type PrefetchProgressPayload = {
  message: string,
  percentage: number,
}

/** Upper bound for a silent prefetch; a first asset install takes minutes. */
const PREFETCH_TIMEOUT_MS = 15 * 60_000

/**
 * Background install of the default server. The Play button stays disabled
 * until it finishes so a fresh install launches lobby instead of waiting on a
 * cold download. A failed prefetch unlocks Play anyway: the launch retries and
 * shows the real error.
 */
export const $prefetch = atom(null, "prefetch").pipe(
  withAssign((_, name) => ({
    server: atom<string | null>(null, `${name}.server`),
    running: atom(false, `${name}.running`),
    ready: atom(false, `${name}.ready`),
    error: atom<string | null>(null, `${name}.error`),
    msg: atom("", `${name}.msg`),
    percent: atom(0, `${name}.percent`),
    apply: action((ctx, state: PrefetchState) => {
      // A second concurrent prefetch returns its "still running" snapshot;
      // never let it downgrade a finished state into an endless spinner.
      if (ctx.get($prefetch.ready) && !state.ready) return

      $prefetch.server(ctx, state.server)
      $prefetch.running(ctx, Boolean(state.running))
      $prefetch.ready(ctx, Boolean(state.ready))
      $prefetch.error(ctx, state.error ? String(state.error) : null)
      if (state.ready) $prefetch.percent(ctx, 100)
    }, `${name}.apply`),
    progress: action((ctx, payload: PrefetchProgressPayload) => {
      $prefetch.msg(ctx, payload.message)
      $prefetch.percent(ctx, payload.percentage)
    }, `${name}.progress`),
    start: reatomAsync(async (ctx) => {
      // The GUI must never be locked by a lost IPC reply: after the timeout the
      // Play button unlocks and the launch installs the remaining files itself.
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("PREFETCH_TIMEOUT")), PREFETCH_TIMEOUT_MS)
      )

      const state = await ctx.schedule(() =>
        Promise.race([invoke<PrefetchState>("prefetch"), timeout])
      )
      $prefetch.apply(ctx, state)

      // A concurrent call can return a "still running" snapshot while the real
      // install finishes in Rust. Watch the backend state until it settles so
      // the Play button can never stay locked on a lost reply.
      if (state.running && !state.ready) {
        const started = Date.now()
        const timer = setInterval(async () => {
          if (Date.now() - started > PREFETCH_TIMEOUT_MS) {
            clearInterval(timer)
            return
          }

          const next = await invoke<PrefetchState>("prefetch_status").catch(() => null)
          if (!next) return

          $prefetch.apply(ctx, next)
          if (next.ready) $content.check(ctx)
          if (!next.running) clearInterval(timer)
        }, 1500)
      }

      // Bundle labels ("Установить"/"Играть") must reflect the fresh install.
      $content.check(ctx)
      return state
    }, `${name}.start`).pipe(
      withStatusesAtom(),
    ),
  }))
)

$prefetch.start.onReject.onCall((ctx, error) => {
  $prefetch.running(ctx, false)
  $prefetch.error(ctx, String(error))
  toast.error(m.toast_prefetch_failed({ error: String(error) }))
})

export const startPlay = reatomAsync(async (ctx) => {
  const nickname = localStorage.getItem("nickname") ?? "Player"

  await invoke("play_action", {
    nickname,
    ramMb: ctx.get($settings.ram),
    server: ctx.get($playTarget),
  })
}, "startPlay").pipe(
  withStatusesAtom(),
)

export const $game = atom(null, "game").pipe(
  withAssign((_, name) => ({
    pid: atom<number | null>(null, `${name}.pid`),
    refresh: reatomAsync(async (ctx) => {
      const pid = await ctx.schedule(() => invoke<number | null>("game_status"))
      $game.pid(ctx, pid ?? null)
      return pid ?? null
    }, `${name}.refresh`),
    // The launcher mirror of the game process: the game outlives the window, so
    // its state comes from Rust events instead of a watcher in the UI.
    listen: action((ctx) => {
      listen<number>("game-started", (event) => {
        $game.pid(ctx, event.payload)
        $dwnld.msg(ctx, m.toast_download_started())
        $dwnld.percent(ctx, 100)
      }).catch(() => {})

      listen<string>("game-failed", (event) => {
        toast.error(event.payload)
      }).catch(() => {})

      listen<number>("game-exited", () => {
        $game.pid(ctx, null)
        $dwnld.msg(ctx, m.toast_download_ready())
        $dwnld.percent(ctx, 0)
        $dwnld.received(ctx, null)
        $dwnld.total(ctx, null)
        $dwnld.bytesPerSecond(ctx, null)
      }).catch(() => {})
    }, `${name}.listen`),
    kill: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("kill_game"))
      // The process may take a moment to disappear.
      for (let i = 0; i < 10; i++) {
        await ctx.schedule(() => new Promise((resolve) => setTimeout(resolve, 500)))
        const pid = await ctx.schedule(() => invoke<number | null>("game_status"))
        $game.pid(ctx, pid ?? null)
        if (!pid) return
      }
    }, `${name}.kill`),
  }))
)

export const cancelPlay = reatomAsync(async (ctx) => {
  // Freeze the progress right away: the backend may still be finishing the
  // current chunk or cleaning up, and a frozen bar reads as "stopped", while an
  // advancing one reads as "the button did nothing".
  batch(ctx, () => {
    $dwnld.cancelling(ctx, true)
    $dwnld.msg(ctx, m.toast_download_stopping())
    $dwnld.percent(ctx, 0)
    $dwnld.received(ctx, null)
    $dwnld.total(ctx, null)
    $dwnld.bytesPerSecond(ctx, null)
  })

  await invoke("cancel_play")
}, "cancelPlay").pipe(
  withStatusesAtom(),
)

startPlay.onFulfill.onCall((ctx) => {
  $game.refresh(ctx)
  $content.check(ctx)
  batch(ctx, () => {
    $dwnld.cancelling(ctx, false)
    $dwnld.msg(ctx, m.toast_download_started())
    $dwnld.percent(ctx, 100)
    $dwnld.received(ctx, null)
  })
})

startPlay.onReject.onCall((ctx, e) => {
  batch(ctx, () => {
    $dwnld.cancelling(ctx, false)
    $dwnld.msg(ctx, m.toast_download_cancelled())
    $dwnld.percent(ctx, 0)
    $dwnld.received(ctx, null)
    $dwnld.total(ctx, null)
    $dwnld.bytesPerSecond(ctx, null)
  })

  // A cancel is not a failure: no error toast and no "see the log" hint.
  if (!isCancelled(e)) toast.error(String(e))
})

export const $serverStatus = atom(null, "serverStatus").pipe(
  withAssign((_, name) => ({
    fetch: reatomAsync(async (ctx) => {
      const res = await ctx.schedule(() =>
        client("server/status", { searchParams: { q: "all" } }).json<WrapRes<Status>>()
      )

      if ("error" in res) throw new Error(res.error)

      // A momentary empty snapshot (panel hiccup) must not wipe the known list.
      if (!res.data?.servers || Object.keys(res.data.servers).length === 0)
        throw new Error(m.toast_servers_unavailable())

      return res.data
    }, `${name}.fetch`).pipe(
      withDataAtom(),
      withStatusesAtom()
    ),
    selected: atom<string | null>(null, `${name}.selected`).pipe(
      withAssign((target, name) => ({
        select: action((ctx, shortName: string) => {
          const raw = ctx.get($serverStatus.fetch.dataAtom)?.servers
          if (!raw) return;

          if (raw[shortName]?.available) {
            target(ctx, shortName);
            localStorage.setItem(REMEMBERED_SERVER_KEY, shortName);
          }
        }, `${name}.select`)
      }))
    )
  }))
)
// A failed status request used to be silent: the list stayed empty with no
// explanation and "play" was still enabled.
$serverStatus.fetch.onReject.onCall((_ctx, error) => {
  toast.error(String(error))
})

export const $selectedServer = atom((ctx) => {
  const target = ctx.spy($serverStatus.selected);
  const data = ctx.spy($serverStatus.fetch.dataAtom);

  if (!target || !data?.servers) return null;

  const server = data.servers[target];
  return server ?? null;
}, "selectedServer")

export type BundleState = "ready" | "outdated" | "missing"

/**
 * Installed content per bundle, from the last successful sync:
 * missing = first install needed, outdated = bundle version changed.
 */
export const $content = atom(null, "content").pipe(
  withAssign((_, name) => ({
    bundles: atom<Record<string, BundleState>>({}, `${name}.bundles`),
    check: reatomAsync(async (ctx) => {
      const data = await ctx.schedule(() =>
        invoke<{ bundles: Record<string, BundleState> }>("content_overview")
      )

      const bundles = data?.bundles ?? {}
      $content.bundles(ctx, bundles)
      return bundles
    }, `${name}.check`),
    /** State of the server the Play button will use. */
    state: atom((ctx): BundleState => {
      const target = ctx.spy($playTarget)
      const bundles = ctx.spy($content.bundles)

      // Unknown (no manifest yet or API error) must not block Play.
      if (!target || Object.keys(bundles).length === 0) return "ready"
      return bundles[`server:${target}`] ?? bundles.base ?? "ready"
    }, `${name}.state`),
  }))
)

/**
 * The network default: the server the API marks with `default` (lobby), with
 * a locally derived fallback for an older API or an empty flag.
 */
export const $defaultServer = atom((ctx) => {
  const data = ctx.spy($serverStatus.fetch.dataAtom)

  return data?.servers ? defaultServerOf(data.servers) : null
}, "defaultServer")

export function defaultServerOf(
  servers: Record<string, StatusPayload>,
): string | null {
  const entries = Object.entries(servers)
  const explicit = entries.find(([, server]) => server.default === true)?.[0]
  if (explicit) return explicit
  if (servers.lobby) return "lobby"
  return entries.find(([, server]) => server.available)?.[0] ?? null
}

/**
 * Server the game joins: the explicit choice while it is online, otherwise the
 * network default, otherwise the first available one. `null` lets the backend
 * resolve the catalog default.
 */
export const $playTarget = atom((ctx) => {
  const data = ctx.spy($serverStatus.fetch.dataAtom)
  const selected = ctx.spy($serverStatus.selected)

  if (!data?.servers) return null
  if (selected && data.servers[selected]?.available) return selected

  const fallback = defaultServerOf(data.servers)
  if (fallback && data.servers[fallback]?.available) return fallback

  const first = Object.entries(data.servers).find(([, server]) => server.available)
  return first?.[0] ?? null
}, "playTarget")

$serverStatus.fetch.onFulfill.onCall((ctx, res) => {
  const current = ctx.get($serverStatus.selected)

  // Keep the player's choice; only fall back when it is gone or offline.
  if (current && res.servers[current]?.available) return

  // Restore the last explicit choice across restarts, then the network default,
  // then any online server.
  const remembered = localStorage.getItem(REMEMBERED_SERVER_KEY)
  const next =
    (remembered && res.servers[remembered]?.available ? remembered : null) ??
    defaultServerOf(res.servers) ??
    Object.entries(res.servers).find(([, server]) => server.available)?.[0] ??
    null

  $serverStatus.selected(ctx, next)
})

$serverStatus.fetch.onFulfill.onCall((ctx) => {
  $content.check(ctx)
})
