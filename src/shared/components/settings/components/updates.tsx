import { useCtx } from "@reatom/npm-solid-js"
import { Show } from "solid-js"
import { $appState } from "../../app/models/app.model"
import { $updates } from "../../update/models/update.model"
import { useAtomAccessor } from "../../../lib/utils"
import { Button } from "../../../ui/button"
import { Icon } from "../../../ui/icon"
import { m } from "../../../../paraglide/messages"

const VersionChip = (props: { value: string, channel: string, onClick: () => void }) => (
  <button
    type="button"
    class="flex items-center gap-2 rounded-xl bg-neutral-700 px-3 py-1 duration-150
      hover:bg-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
    onClick={props.onClick}
  >
    <span class="text-sm font-semibold text-white">{props.value}</span>
    <span class="text-[11px] uppercase text-white/50">{props.channel}</span>
  </button>
)

const Toggle = (props: { checked: boolean, label: string, onChange: () => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={props.checked}
    aria-label={props.label}
    class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full duration-150
      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
    classList={{
      "bg-green-600": props.checked,
      "bg-neutral-700": !props.checked,
    }}
    onClick={props.onChange}
  >
    <span
      class="inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-150"
      classList={{
        "translate-x-6": props.checked,
        "translate-x-1": !props.checked,
      }}
    />
  </button>
)

export const UpdatesPanel = (props: { onVersionTap: () => void }) => {
  const ctx = useCtx()
  const version = useAtomAccessor($appState.version)
  const channel = useAtomAccessor($appState.channel)
  const autoCheck = useAtomAccessor($updates.autoCheck)
  const info = useAtomAccessor($updates.info)
  const phase = useAtomAccessor($updates.phase)
  const progress = useAtomAccessor($updates.progress)
  const error = useAtomAccessor($updates.error)

  const percent = () => Math.max(0, Math.min(100, Math.round(progress())))
  const checking = () => phase() === "checking"
  const downloading = () => phase() === "downloading"
  const ready = () => phase() === "ready"
  const hasUpdate = () => Boolean(info()) && !checking()
  const checkFailed = () => phase() === "error" && !info()
  const downloadFailed = () => phase() === "error" && Boolean(info())

  const toggleAutoCheck = () => {
    const next = !autoCheck()
    $updates.setAutoCheck(ctx, next)
    if (next && !info()) void $updates.check(ctx)
  }

  return (
    <div class="flex flex-col gap-4 w-full">
      <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-neutral-800/40 p-4 w-full">
        <div class="flex flex-wrap items-center gap-3 min-w-0">
          <span class="text-white text-xl font-medium">{m.update_current_version()}</span>
          <VersionChip
            value={version() || "—"}
            channel={channel() || "dev"}
            onClick={props.onVersionTap}
          />
        </div>
        <div class="flex items-center gap-3">
          <div class="flex flex-col items-end gap-0.5 text-right">
            <span class="text-sm font-medium text-white">{m.update_auto_check()}</span>
            <span class="text-xs text-white/50">{m.update_auto_check_hint()}</span>
          </div>
          <Toggle
            checked={autoCheck()}
            label={m.update_auto_check()}
            onChange={toggleAutoCheck}
          />
        </div>
      </div>

      <Show when={checking()}>
        <p class="flex items-center gap-2 px-1 text-xs text-white/50">
          <Icon name="sprite:loader-2" class="size-4 animate-spin" />
          {m.update_checking()}
        </p>
      </Show>

      <Show when={checkFailed()}>
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 w-full">
          <span class="text-sm text-red-300">
            {m.update_check_error({ error: error() ?? "—" })}
          </span>
          <Button type="button" class="h-9 px-3 text-xs" onClick={() => $updates.check(ctx)}>
            {m.update_retry()}
          </Button>
        </div>
      </Show>

      <Show when={hasUpdate()}>
        <div class="relative overflow-hidden rounded-xl border border-green-500/30 bg-neutral-800/40 p-4 w-full">
          <div class="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-green-400/70 to-transparent" />

          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <span class="mt-1.5 size-2.5 shrink-0 rounded-full bg-green-400" />
              <div class="flex flex-col gap-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-white text-lg font-semibold">
                    {m.update_available_title()}
                  </h3>
                  <span class="rounded-lg bg-green-500/15 px-2 py-0.5 text-xs font-semibold text-green-400">
                    v{info()!.version}
                  </span>
                </div>
                <p class="text-xs text-white/50">
                  {m.update_available_meta({
                    version: info()!.version,
                    current: version() || info()!.currentVersion,
                  })}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="success"
              class="h-10 px-4"
              classList={{ "invisible pointer-events-none": downloading() || ready() || downloadFailed() }}
              tabIndex={downloading() || ready() || downloadFailed() ? -1 : 0}
              aria-hidden={downloading() || ready() || downloadFailed()}
              onClick={() => {
                if (downloading() || ready() || downloadFailed()) return
                void $updates.download(ctx)
              }}
            >
              {m.update_download()}
            </Button>
          </div>

          <Show when={downloadFailed()}>
            <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span class="text-xs text-red-300">
                {m.update_download_error({ error: error() ?? "—" })}
              </span>
              <Button
                type="button"
                class="h-9 px-3 text-xs"
                onClick={() => $updates.download(ctx)}
              >
                {m.update_retry()}
              </Button>
            </div>
          </Show>

          <Show when={downloading() || ready()}>
            <div class="mt-4 flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span classList={{ "text-green-400": ready(), "text-white/60": downloading() }}>
                  {ready() ? m.update_ready() : m.update_downloading()}
                </span>
                <span class="font-medium text-white">{percent()}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent()}
                class="h-2 w-full overflow-hidden rounded-full bg-neutral-700/70"
              >
                <div
                  class="h-full rounded-full bg-green-500 transition-all duration-200"
                  style={{ width: `${percent()}%` }}
                />
              </div>
              <Show when={ready()}>
                <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span class="text-xs text-white/50">{m.update_ready_hint()}</span>
                  <Button
                    type="button"
                    variant="success"
                    class="h-10 px-4"
                    onClick={() => $updates.restart(ctx)}
                  >
                    {m.update_restart()}
                  </Button>
                </div>
              </Show>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={!info() && !checking() && !checkFailed()}>
        <p class="flex items-center gap-2 px-1 text-xs text-white/50">
          <span classList={{
            "size-2 rounded-full": true,
            "bg-green-400": autoCheck(),
            "bg-neutral-600": !autoCheck(),
          }} />
          {autoCheck() ? m.update_latest() : m.update_check_disabled()}
        </p>
      </Show>
    </div>
  )
}
