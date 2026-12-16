import { reatomAsync, withStatusesAtom } from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { m } from "../../../../paraglide/messages"
import { $content, $disk } from "../../main/models/main.model"

export type RepairReport = {
  checked: number,
  repaired: number,
  removed: number,
}

export type RollbackReport = {
  restored: number,
  removed: number,
}

/** Maintenance actions for the selected server: diagnostics, repair, rollback. */
export const $service = atom(null, "service").pipe(
  withAssign((_, name) => ({
    diagnostics: reatomAsync(async (ctx, server?: string | null) => {
      const path = await ctx.schedule(() =>
        invoke<string>("diagnostics_export", { server: server ?? null })
      )
      toast.success(m.settings_diagnostics_saved({ path }))
      return path
    }, {
      name: `${name}.diagnostics`,
      onReject: (_ctx, error) => {
        toast.error(m.settings_service_failed({ error: String(error) }))
      },
    }).pipe(withStatusesAtom()),
    repair: reatomAsync(async (ctx, server?: string | null) => {
      const report = await ctx.schedule(() =>
        invoke<RepairReport>("repair_server", { server: server ?? null })
      )
      $content.check(ctx)
      $disk.usage(ctx)
      toast.success(m.settings_repair_done({
        checked: report.checked,
        repaired: report.repaired,
        removed: report.removed,
      }))
      return report
    }, {
      name: `${name}.repair`,
      onReject: (_ctx, error) => {
        toast.error(m.settings_service_failed({ error: String(error) }))
      },
    }).pipe(withStatusesAtom()),
    rollback: reatomAsync(async (ctx, server?: string | null) => {
      const report = await ctx.schedule(() =>
        invoke<RollbackReport>("rollback_server", { server: server ?? null })
      )
      $content.check(ctx)
      $disk.usage(ctx)
      toast.success(m.settings_rollback_done({
        restored: report.restored,
        removed: report.removed,
      }))
      return report
    }, {
      name: `${name}.rollback`,
      onReject: (_ctx, error) => {
        toast.error(m.settings_service_failed({ error: String(error) }))
      },
    }).pipe(withStatusesAtom()),
  }))
)
