import { reatomAsync, withDataAtom, withStatusesAtom } from "@reatom/async"
import { action, atom, batch, type Ctx } from "@reatom/core"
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
  $dwnld.percent(ctx, percentage)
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
let prefetchDebounce: ReturnType<typeof setTimeout> | null = null

/** Selection changes fire fast; only the last one should start an install. */
function schedulePrefetch(ctx: Ctx, server: string) {
  if (prefetchDebounce) clearTimeout(prefetchDebounce)

  prefetchDebounce = setTimeout(() => {
    prefetchDebounce = null
    $prefetch.start(ctx, server)
  }, 400)
}

function stopPrefetchWatcher() {
  if (prefetchWatcher) {
    clearInterval(prefetchWatcher)
    prefetchWatcher = null
  }
}

/**
 * Poll the backend while an install runs. The command reply alone is not
 * enough: a second call returns a "running" snapshot, and a lost reply must
 * not leave the Play button locked.
 */
function watchPrefetch(ctx: Ctx) {
  if (prefetchWatcher) return

  const started = Date.now()
  prefetchWatcher = setInterval(async () => {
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
  }, 1500)
}

/**
 * Per-server background installs. The Play button is gated by the state of the
 * server it would launch; a failure or watchdog timeout unlocks it so the
 * launch retries and shows the real error.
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

      // A second concurrent prefetch returns an older "still running" snapshot;
      // never let it downgrade a finished state into an endless spinner.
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
      // Show the pending state on the list item immediately; the Rust command
      // only reports progress after resolving the server.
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
      setTimeout(() => watchPrefetch(ctx), 3000)

      const state = await invoke<PrefetchState>("prefetch", { server: server ?? null })
      const previousError = state.server
        ? ctx.get($prefetch.states)[state.server]?.error
        : undefined

      $prefetch.apply(ctx, state)

      if (state.error && state.error !== previousError && !isCancelled(state.error)) {
        toast.error(m.toast_prefetch_failed({ error: state.error }))
      }

      if (state.running) watchPrefetch(ctx)

      // Bundle labels ("Установить"/"Играть") must reflect the fresh install.
      $content.check(ctx)
      return state
    }, `${name}.start`).pipe(
      withStatusesAtom(),
    ),
  }))
)

$prefetch.start.onReject.onCall((_ctx, error) => {
  if (!isCancelled(error)) {
    toast.error(m.toast_prefetch_failed({ error: String(error) }))
  }
})

export const startPlay = reatomAsync(async (ctx) => {
  const nickname = localStorage.getItem("nickname") ?? "Player"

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
  },
  onReject: (ctx) => {
    backendActiveAtom(ctx, false)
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

  // A successful launch proves the install is healthy; clear a stale prefetch
  // error badge for this server.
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

/** Disk usage and the catalog-based cleanup of unused runtimes/content. */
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
      toast.success(m.settings_disk_freed({ size: formatMegabytes(report.freed) }))
      return report
    }, `${name}.cleanup`).pipe(
      withStatusesAtom(),
    ),
  }))
)

function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)} МБ`
}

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
            // Clicking the selected server is a no-op: no second install.
            if (ctx.get(target) === shortName) return

            target(ctx, shortName);
            localStorage.setItem(REMEMBERED_SERVER_KEY, shortName);
            // Warm this server's runtime/content while the player looks around.
            schedulePrefetch(ctx, shortName);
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

/** Bundle keys are versioned once the manifest carries client versions. */
export function serverBundleKey(server: string, minecraft?: string | null): string {
  return minecraft ? `server:${server}:${minecraft}` : `server:${server}`
}

export function baseBundleKey(minecraft?: string | null): string {
  return minecraft ? `base:${minecraft}` : "base"
}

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
      const data = ctx.spy($serverStatus.fetch.dataAtom)
      const bundles = ctx.spy($content.bundles)

      // Unknown (no manifest yet or API error) must not block Play.
      if (!target || Object.keys(bundles).length === 0) return "ready"

      const minecraft = data?.servers[target]?.runtime?.minecraft
      return (
        bundles[serverBundleKey(target, minecraft)] ??
        bundles[`server:${target}`] ??
        bundles[baseBundleKey(minecraft)] ??
        bundles.base ??
        "ready"
      )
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

  // The catalog default is warmed right after login; only a remembered
  // non-default choice needs its own background install here.
  if (next && next !== current && next !== defaultServerOf(res.servers)) {
    schedulePrefetch(ctx, next)
  }
})

$serverStatus.fetch.onFulfill.onCall((ctx) => {
  $content.check(ctx)
})
