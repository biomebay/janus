import { reatomAsync, withStatusesAtom } from "@reatom/async"
import { action, atom, type Ctx } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { persistSession } from "./auth.model"

export type QrStart = {
  token: string,
  url: string,
  expiresIn?: number | null,
}

export type QrPollOutcome =
  | { status: "pending" }
  | { status: "expired" }
  | {
      status: "session",
      nickname: string,
      expiresAt: string,
      avatar: string,
      deviceStatus?: string | null,
    }

export type QrViewStatus = "loading" | "pending" | "expired" | "error"

let pollTimer: ReturnType<typeof setTimeout> | null = null
let generation = 0

function stopTimer() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

function schedulePoll(ctx: Ctx, token: string, run: number, failures: number) {
  stopTimer()
  pollTimer = setTimeout(() => {
    pollTimer = null
    void pollOnce(ctx, token, run, failures)
  }, 1500)
}

async function pollOnce(ctx: Ctx, token: string, run: number, failures: number) {
  if (run !== generation) return

  try {
    const outcome = await invoke<QrPollOutcome>("auth_qr_poll", { token })
    if (run !== generation) return

    if (outcome.status === "pending") {
      schedulePoll(ctx, token, run, failures)
      return
    }

    if (outcome.status === "expired") {
      $qr.status(ctx, "expired")
      return
    }

    stopTimer()
    $qr.token(ctx, null)
    $qr.url(ctx, null)
    persistSession({
      nickname: outcome.nickname,
      expiresAt: outcome.expiresAt,
      avatar: outcome.avatar,
      deviceStatus: outcome.deviceStatus ?? undefined,
    })
    window.location.href = "/"
  } catch (error) {
    if (run !== generation) return

    // A short network hiccup must not throw away a QR the player is scanning.
    if (failures + 1 >= 5) {
      $qr.status(ctx, "error")
      $qr.error(ctx, String(error))
      return
    }

    schedulePoll(ctx, token, run, failures + 1)
  }
}

/** Launcher QR login: generate a QR, poll status and enter after web approval. */
export const $qr = atom(null, "qr").pipe(
  withAssign((_, name) => ({
    token: atom<string | null>(null, `${name}.token`),
    url: atom<string | null>(null, `${name}.url`),
    status: atom<QrViewStatus>("loading", `${name}.status`),
    error: atom<string | null>(null, `${name}.error`),
    start: reatomAsync(async (ctx) => {
      const run = ++generation
      stopTimer()
      $qr.token(ctx, null)
      $qr.url(ctx, null)
      $qr.error(ctx, null)
      $qr.status(ctx, "loading")

      try {
        const data = await invoke<QrStart>("auth_qr_start")
        if (run !== generation) {
          void invoke("auth_qr_cancel", { token: data.token }).catch(() => undefined)
          return null
        }

        $qr.token(ctx, data.token)
        $qr.url(ctx, data.url)
        $qr.status(ctx, "pending")
        schedulePoll(ctx, data.token, run, 0)
        return data
      } catch (error) {
        if (run !== generation) return null
        $qr.status(ctx, "error")
        $qr.error(ctx, String(error))
        return null
      }
    }, {
      name: `${name}.start`,
    }).pipe(withStatusesAtom()),
    cancel: action((ctx) => {
      generation += 1
      stopTimer()
      const token = ctx.get($qr.token)
      if (token) void invoke("auth_qr_cancel", { token }).catch(() => undefined)
      $qr.token(ctx, null)
      $qr.url(ctx, null)
      $qr.error(ctx, null)
    }, `${name}.cancel`),
  }))
)
