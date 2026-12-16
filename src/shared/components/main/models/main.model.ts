import { reatomAsync, withDataAtom, withErrorAtom, withStatusesAtom } from "@reatom/async"
import { action, atom, batch, type Ctx } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { m } from "../../../../paraglide/messages"
import { api } from "../../../lib/client"
import { formatBytes } from "../../../lib/format"
import type { ApiData } from "../../../api/types"
import { toast } from "solid-sonner"
import { $settings } from "../../settings/models/settings.model"
import { session } from "../../auth/models/auth.model"
import { listenEvent } from "../../../lib/events"

/** Rust returns this marker when the player stopped the launch themselves. */
export const CANCEL_MARKER = "__janus_cancelled__"

/** Last explicitly selected server, restored across restarts. */
const REMEMBERED_SERVER_KEY = "server"

export const isCancelled = (error: unknown) => String(error).includes(CANCEL_MARKER)

export type ProgressPayload = {
  message: string,
  /** Absent on retry messages: keep the percentage the bar already shows. */
  percentage?: number,
  received?: number,
  total?: number,
  bytesPerSecond?: number,
}

export type Status = ApiData<"/server/status", "get">
export type StatusPayload = Status["servers"][string]

let playPoll: ReturnType<typeof setInterval> | null = null

const backendActiveAtom = atom(false, "dwnld.backendActive")

const syncPlayState = reatomAsync(async (ctx) => {
  const active = await ctx.schedule(() => invoke<boolean>("play_state"));
  backendActiveAtom(ctx, active);
  return active;
}, "dwnld.syncState")

const watchPlayState = action((ctx) => {
  if (playPoll) clearInterval(playPoll);

  const tick = () => {
    syncPlayState(ctx)
      .then((active) => {
        if (active || !playPoll) return;

        clearInterval(playPoll);
        playPoll = null;
        $game.refresh(ctx);
      })
      .catch(() => undefined);
  };

  tick();
  playPoll = setInterval(tick, 2_000);
}, "dwnld.watch")

export const $dwnld = atom(null, "dwnld").pipe(
  withAssign((_, name) => ({
    msg: atom<string>(m.toast_download_ready(), `${name}.msg`),
    /** Launching in the Rust process; survives a webview reload. */
    backendActive: backendActiveAtom,
    isActive: atom<boolean>((ctx): boolean => (
      ctx.spy(startPlay.statusesAtom).isPending || ctx.spy(backendActiveAtom)
    ), `${name}.isActive`),
    syncState: syncPlayState,
    watch: watchPlayState,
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
  if (typeof percentage === "number") $dwnld.percent(ctx, percentage)
  $dwnld.received(ctx, received ?? null)
  $dwnld.total(ctx, total ?? null)
  $dwnld.bytesPerSecond(ctx, bytesPerSecond ?? null)

}, "$dwnld.applyProgress")

export type PrefetchState = {
  server: string | null,
  minecraft: string | null,
  running: boolean,
  ready: boolean,
  error: string | null,
}

export type PrefetchProgressPayload = {
  server: string,
  message: string,
  percentage: number,
}

/** Watchdog for a lost IPC reply; the work itself can take minutes. */
const PREFETCH_WATCHDOG_MS = 15 * 60_000

let prefetchWatcher: ReturnType<typeof setInterval> | null = null
let prefetchWatchStart: ReturnType<typeof setTimeout> | null = null

function stopPrefetchWatcher() {
  if (prefetchWatcher) {
    clearInterval(prefetchWatcher)
    prefetchWatcher = null
  }

  if (prefetchWatchStart) {
    clearTimeout(prefetchWatchStart)
    prefetchWatchStart = null
  }
}

/**
 * Poll the backend during an install: a second call returns a running snapshot,
 * and a lost IPC reply must not leave Play locked.
 */
function watchPrefetch(ctx: Ctx) {
  if (prefetchWatcher) return

  const started = Date.now()
  let busy = false

  prefetchWatcher = setInterval(async () => {
    if (busy) return
    busy = true

    try {
      if (Date.now() - started > PREFETCH_WATCHDOG_MS) {
        stopPrefetchWatcher()
        return
      }

      const states = await invoke<Record<string, PrefetchState>>("prefetch_status").catch(() => null)
      if (!states) return

      for (const state of Object.values(states)) $prefetch.apply(ctx, state)

      if (!Object.values(states).some((state) => state.running)) {
        stopPrefetchWatcher()

        // Drop local pending markers the backend does not know about (a lost
        // reply): otherwise they would keep the Play button locked forever.
        const local = ctx.get($prefetch.states)
        const cleaned = { ...local }
        let changed = false

        for (const key of Object.keys(cleaned)) {
          if (cleaned[key].running && !states[key]) {
            delete cleaned[key]
            changed = true
          }
        }

        if (changed) $prefetch.states(ctx, cleaned)
        $content.check(ctx)
      }
    } finally {
      busy = false
    }
  }, 1500)
}

function schedulePrefetchWatcher(ctx: Ctx) {
  if (prefetchWatcher || prefetchWatchStart) return

  prefetchWatchStart = setTimeout(() => {
    prefetchWatchStart = null
    watchPrefetch(ctx)
  }, 3000)
}

/**
 * Per-server background installs; a failure or watchdog timeout unlocks Play so
 * the launch retries and shows the real error.
 */
export const $prefetch = atom(null, "prefetch").pipe(
  withAssign((_, name) => ({
    states: atom<Record<string, PrefetchState>>({}, `${name}.states`),
    msg: atom<Record<string, string>>({}, `${name}.msg`),
    percent: atom<Record<string, number>>({}, `${name}.percent`),

    apply: action((ctx, state: PrefetchState) => {
      const server = state.server
      if (!server) return

      const states = ctx.get($prefetch.states)
      const current = states[server]

      // An older "still running" snapshot must not downgrade a finished state.
      if (current?.ready && !state.ready) return

      $prefetch.states(ctx, { ...states, [server]: { ...state, server } })

      if (state.ready) {
        $prefetch.percent(ctx, { ...ctx.get($prefetch.percent), [server]: 100 })
      }
    }, `${name}.apply`),

    progress: action((ctx, payload: PrefetchProgressPayload) => {
      const server = payload.server
      if (!server) return

      const states = ctx.get($prefetch.states)
      const current = states[server]
      if (current?.ready) return

      $prefetch.percent(ctx, { ...ctx.get($prefetch.percent), [server]: payload.percentage })
      $prefetch.msg(ctx, { ...ctx.get($prefetch.msg), [server]: payload.message })

      if (!current?.running) {
        $prefetch.states(ctx, {
          ...states,
          [server]: {
            server,
            minecraft: current?.minecraft ?? null,
            running: true,
            ready: false,
            error: null,
          },
        })
      }
    }, `${name}.progress`),

    start: reatomAsync(async (ctx, server?: string) => {
      // Show pending immediately: Rust reports progress only after resolving
      // the server.
      if (server) {
        const states = ctx.get($prefetch.states)

        if (!states[server]?.running && !states[server]?.ready) {
          $prefetch.states(ctx, {
            ...states,
            [server]: { server, minecraft: null, running: true, ready: false, error: null },
          })
        }
      }

      // The watchdog covers an IPC reply that never arrives.
      schedulePrefetchWatcher(ctx)

      const state = await invoke<PrefetchState>("prefetch", { server: server ?? null })
      const previousError = state.server
        ? ctx.get($prefetch.states)[state.server]?.error
        : undefined

      $prefetch.apply(ctx, state)

      if (state.error && state.error !== previousError && !isCancelled(state.error)) {
        toast.error(m.toast_prefetch_failed({ error: state.error }))
      }

      if (state.running) watchPrefetch(ctx)

      $content.check(ctx)
      return state
    }, {
      name: `${name}.start`,
      onReject: (_ctx, error) => {
        if (!isCancelled(error)) {
          toast.error(m.toast_prefetch_failed({ error: String(error) }))
        }
      },
    }).pipe(
      withStatusesAtom(),
    ),
  }))
)

export const startPlay = reatomAsync(async (ctx) => {
  const nickname = session().nickname || "Player"

  backendActiveAtom(ctx, true)

  await invoke("play_action", {
    nickname,
    ramMb: ctx.get($settings.ram),
    server: ctx.get($playTarget),
  })
}, {
  name: "startPlay",
  onFulfill: (ctx) => {
    backendActiveAtom(ctx, false)
    $game.refresh(ctx)
    $content.check(ctx)

    // A successful launch clears a stale prefetch error badge for this server.
    const server = ctx.get($playTarget)
    if (server) {
      $prefetch.apply(ctx, { server, minecraft: null, running: false, ready: true, error: null })
    }

    batch(ctx, () => {
      $dwnld.cancelling(ctx, false)
      $dwnld.msg(ctx, m.toast_download_started())
      $dwnld.percent(ctx, 100)
      $dwnld.received(ctx, null)
    })
  },
  onReject: (ctx, e) => {
    backendActiveAtom(ctx, false)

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
  },
}).pipe(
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
    // Game state comes from Rust events: the game outlives the window, so a
    // watcher in the UI would miss it.
    listen: action((ctx) => {
      listenEvent<number>("game-started", (pid) => {
        $game.pid(ctx, pid)
        $dwnld.msg(ctx, m.toast_download_started())
        $dwnld.percent(ctx, 100)
      })

      listenEvent<string>("game-failed", (error) => {
        toast.error(error, { duration: 10_000 })
      })

      listenEvent<number>("game-exited", () => {
        $game.pid(ctx, null)
        $dwnld.msg(ctx, m.toast_download_ready())
        $dwnld.percent(ctx, 0)
        $dwnld.received(ctx, null)
        $dwnld.total(ctx, null)
        $dwnld.bytesPerSecond(ctx, null)
      })
    }, `${name}.listen`),
    kill: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("kill_game"))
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
  // Freeze the bar at once: an advancing bar while stopping reads as a dead
  // button.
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

export type DiskUsage = {
  total: number,
  runtimes: number,
  assets: number,
  libraries: number,
  mods: number,
  java: number,
  packs: number,
}

export type CleanupReport = {
  freed: number,
  removed: string[],
}

/** Disk usage and catalog-based cleanup of unused runtimes/content. */
export const $disk = atom(null, "disk").pipe(
  withAssign((_, name) => ({
    usage: reatomAsync(async (ctx) => {
      return await ctx.schedule(() => invoke<DiskUsage>("disk_usage"))
    }, `${name}.usage`).pipe(
      withDataAtom(null),
      withStatusesAtom(),
    ),
    cleanup: reatomAsync(async (ctx) => {
      const keep = [ctx.get($serverStatus.selected), ctx.get($defaultServer)]
        .filter((server): server is string => Boolean(server))

      const report = await ctx.schedule(() =>
        invoke<CleanupReport>("cleanup_content", { keep })
      )

      $disk.usage(ctx)
      toast.success(m.settings_disk_freed({ size: formatBytes(report.freed) }))
      return report
    }, `${name}.cleanup`).pipe(
      withStatusesAtom(),
    ),
  }))
)

export const $serverStatus = atom(null, "serverStatus").pipe(
  withAssign((_, name) => ({
    fetch: reatomAsync(async (ctx) => {
      const { data, error } = await ctx.schedule(() =>
        api().GET("/server/status", { params: { query: { q: "all" } } })
      )

      if (error) throw new Error(error.error)

      const status = data?.data

      // A momentary empty snapshot (panel hiccup) must not wipe the known list.
      if (!status?.servers || Object.keys(status.servers).length === 0)
        throw new Error(m.toast_servers_unavailable())

      return status
    }, {
      name: `${name}.fetch`,
      // A failed status request used to leave an empty list with Play enabled.
      onReject: (_ctx, error) => {
        toast.error(String(error))
      },
      onFulfill: (ctx, res) => {
        const current = ctx.get($serverStatus.selected)

        if (!current || !res.servers[current]?.available) {
          // Restore the last explicit choice across restarts, then the network
          // default, then any online server.
          const remembered = localStorage.getItem(REMEMBERED_SERVER_KEY)
          const next =
            (remembered && res.servers[remembered]?.available ? remembered : null) ??
            defaultServerOf(res.servers) ??
            Object.entries(res.servers).find(([, server]) => server.available)?.[0] ??
            null

          $serverStatus.selected(ctx, next)
        }

        $content.check(ctx)
      },
    }).pipe(
      withDataAtom(),
      withStatusesAtom(),
      withErrorAtom()
    ),
    selected: atom<string | null>(null, `${name}.selected`).pipe(
      withAssign((target, name) => ({
        select: action((ctx, shortName: string) => {
          const raw = ctx.get($serverStatus.fetch.dataAtom)?.servers
          if (!raw) return;

          if (raw[shortName]?.available) {
            // Clicking the selected server is a no-op: no second install.
            if (ctx.get(target) === shortName) return

            target(ctx, shortName);
            localStorage.setItem(REMEMBERED_SERVER_KEY, shortName);
          }
        }, `${name}.select`)
      }))
    )
  }))
)
export type BundleState = "ready" | "outdated" | "missing"

/** Bundle keys are versioned once the manifest carries client versions. */
export function serverBundleKey(server: string, minecraft?: string | null): string {
  return minecraft ? `server:${server}:${minecraft}` : `server:${server}`
}

export function baseBundleKey(minecraft?: string | null): string {
  return minecraft ? `base:${minecraft}` : "base"
}

/** Bundle state for one server, including the legacy unversioned keys. */
export function contentStateFor(
  bundles: Record<string, BundleState>,
  server: string,
  minecraft?: string | null,
): BundleState {
  return (
    bundles[serverBundleKey(server, minecraft)] ??
    bundles[`server:${server}`] ??
    bundles[baseBundleKey(minecraft)] ??
    bundles.base ??
    "ready"
  )
}

/**
 * Installed content per bundle, from the last successful sync:
 * missing = first install needed, outdated = bundle version changed.
 */
export const $content = atom(null, "content").pipe(
  withAssign((_, name) => ({
    bundles: atom<Record<string, BundleState>>({}, `${name}.bundles`),
    check: reatomAsync(async (ctx) => {
      const server = ctx.get($playTarget)
      const data = await ctx.schedule(() =>
        invoke<{ bundles: Record<string, BundleState> }>("content_overview", { server })
      )

      const bundles = data?.bundles ?? {}
      $content.bundles(ctx, bundles)
      return bundles
    }, `${name}.check`),
    state: atom((ctx): BundleState => {
      const target = ctx.spy($playTarget)
      const data = ctx.spy($serverStatus.fetch.dataAtom)
      const bundles = ctx.spy($content.bundles)

      // Unknown (no manifest yet or API error) must not block Play.
      if (!target || Object.keys(bundles).length === 0) return "ready"

      const minecraft = data?.servers[target]?.runtime?.minecraft
      return contentStateFor(bundles, target, minecraft)
    }, `${name}.state`),
  }))
)

/**
 * Network default: the server the API marks with `default` (lobby), with a
 * local fallback for an older API or an empty flag.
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
