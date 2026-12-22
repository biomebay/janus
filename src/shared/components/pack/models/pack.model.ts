import { reatomAsync, withStatusesAtom } from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { $playTarget } from "../../main/models/main.model"
import { m } from "../../../../paraglide/messages"

export type PackMetaPayload = {
  url: string,
  sha256: string,
  size: number | null,
  version: string,
  installedAt?: number | null,
}

export type PackCheckPayload =
  | { status: "current", meta: PackMetaPayload }
  | {
      status: "outdated",
      remote: PackMetaPayload,
      currentVersion: string | null,
      currentInstalledAt?: number | null,
    }
  | { status: "unknown", reason: string }

export type PackProgressPayload = {
  message: string,
  percentage: number,
  received?: number,
  total?: number,
  bytesPerSecond?: number,
}

const unknownPack = (error: unknown): Extract<PackCheckPayload, { status: "unknown" }> => ({
  status: "unknown",
  reason: String(error),
})

let packSeq = 0

export const $packState = atom(null, "packState").pipe(
  withAssign((_, name) => ({
    check: atom<PackCheckPayload | null>(null, `${name}.check`),
    progress: atom<PackProgressPayload | null>(null, `${name}.progress`),
    server: atom<string | null>(null, `${name}.server`),
  }))
)

export const $pack = atom(null, "pack").pipe(
  withAssign((_, name) => ({
    check: reatomAsync(async (ctx): Promise<PackCheckPayload> => {
      const requestId = ++packSeq
      const server = ctx.get($playTarget)

      if (ctx.get($packState.server) !== server) {
        $packState.server(ctx, server)
        $packState.check(ctx, null)
      }

      try {
        const res: PackCheckPayload = await ctx.schedule(() =>
          invoke<PackCheckPayload>("pack_check", { server })
        )

        if (requestId !== packSeq || ctx.get($playTarget) !== server) return res

        $packState.check(ctx, res)
        return res
      } catch (error) {
        if (requestId !== packSeq || ctx.get($playTarget) !== server) {
          return unknownPack(error)
        }

        const res = unknownPack(error)
        $packState.check(ctx, res)
        toast.error(m.pack_error({ error: res.reason }))
        return res
      }
    }, {
      name: `${name}.check`,
    }).pipe(
      withStatusesAtom(),
    ),
    update: reatomAsync(async (ctx): Promise<PackMetaPayload> => {
      const requestId = ++packSeq
      const server = ctx.get($playTarget)
      await ctx.schedule(() => invoke("pack_update", { server }))

      const res: PackCheckPayload = await ctx.schedule(() =>
        invoke<PackCheckPayload>("pack_check", { server })
      )
      if (requestId !== packSeq || ctx.get($playTarget) !== server) {
        if (res.status === "current") return res.meta
        if (res.status === "outdated") return res.remote
        throw new Error(res.reason)
      }

      $packState.server(ctx, server)
      $packState.check(ctx, res)
      $packState.progress(ctx, null)
      if (res.status !== "current" && res.status !== "outdated") {
        throw new Error(res.reason)
      }
      return res.status === "current" ? res.meta : res.remote
    }, {
      name: `${name}.update`,
      onFulfill: (_ctx, meta) => {
        toast.success(m.pack_updated({ version: meta.version }))
      },
      onReject: (ctx, e) => {
        $packState.progress(ctx, null)
        toast.error(m.pack_error({ error: String(e) }))
      },
    }).pipe(
      withStatusesAtom(),
    ),
  }))
)
export const $packChecking = atom((ctx) => ctx.spy($pack.check.statusesAtom).isPending, "packChecking")
export const $packUpdating = atom((ctx) => ctx.spy($pack.update.statusesAtom).isPending, "packUpdating")

export const $packLabel = atom((ctx) => {
  const check = ctx.spy($packState.check)

  if (!check) return m.pack_checking()
  if (check.status === "current") return m.pack_current({ version: check.meta.version })
  if (check.status === "outdated") {
    return check.currentVersion
      ? m.pack_outdated({ version: check.remote.version })
      : m.pack_missing({ version: check.remote.version })
  }
  return m.pack_unknown()
})

export const $packOutdated = atom((ctx) => {
  return ctx.spy($packState.check)?.status === "outdated"
})
