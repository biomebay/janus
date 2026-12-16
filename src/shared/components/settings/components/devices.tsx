import { useCtx } from "@reatom/npm-solid-js"
import { createEffect, createSignal, For, Show } from "solid-js"
import { $settings } from "../models/settings.model"
import { $devices, type DeviceView, type SessionView } from "../models/devices.model"
import { Button } from "../../../ui/button"
import { TextField, TextFieldInput, TextFieldLabel } from "../../../ui/text-field"
import { useAtomAccessor } from "../../../lib/utils"
import { m } from "../../../../paraglide/messages"
import { getLocale } from "../../../../paraglide/runtime"

const formatDate = (value?: string | null) => {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(getLocale() === "ru" ? "ru-RU" : "en-US")
}

const formatTime = (millis: number) => {
  if (!millis) return "—"
  return new Date(millis).toLocaleTimeString(getLocale() === "ru" ? "ru-RU" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

const statusLabel = (status: DeviceView["status"]) => {
  if (status === "active") return m.devices_status_active()
  if (status === "pending") return m.devices_status_pending()
  return m.devices_status_revoked()
}

const statusClass = (status: DeviceView["status"]) => {
  if (status === "active") return "bg-green-600/15 text-green-300"
  if (status === "pending") return "bg-amber-500/15 text-amber-300"
  return "bg-red-600/15 text-red-300"
}

const DeviceRow = (props: {
  device: DeviceView
  current: boolean
  disabled: boolean
  busy: boolean
  onApprove: () => void
  onRevoke: () => void
}) => (
  <div class="flex flex-col gap-3 rounded-xl bg-neutral-800/60 p-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex min-w-0 flex-col gap-1">
      <div class="flex flex-wrap items-center gap-2">
        <span class="truncate text-white font-medium">{props.device.name}</span>
        <span class={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusClass(props.device.status)}`}>
          {statusLabel(props.device.status)}
        </span>
        <Show when={props.current}>
          <span class="rounded-full bg-neutral-700 px-2 py-0.5 text-[11px] text-white/70">
            {m.devices_current()}
          </span>
        </Show>
      </div>
      <span class="text-xs text-white/50">
        {[props.device.platform, props.device.launcherVersion].filter(Boolean).join(" · ")}
      </span>
      <span class="text-xs text-white/40">
        {m.devices_created({ date: formatDate(props.device.createdAt) })}
        {" · "}
        {m.devices_last_seen({ date: formatDate(props.device.lastSeenAt) })}
      </span>
    </div>
    <div class="flex shrink-0 flex-wrap gap-2">
      <Show when={props.device.status === "pending"}>
        <Button
          type="button"
          size="sm"
          variant="success"
          class="h-8 px-3"
          disabled={props.disabled || props.busy}
          onClick={props.onApprove}
        >
          {m.devices_approve()}
        </Button>
      </Show>
      <Show when={props.device.status !== "revoked"}>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          class="h-8 px-3"
          disabled={props.disabled || props.busy || props.current}
          title={props.current ? m.devices_current_revoke_hint() : undefined}
          onClick={props.onRevoke}
        >
          {m.devices_revoke()}
        </Button>
      </Show>
    </div>
  </div>
)

const sessionTitle = (session: SessionView) => {
  if (session.client === "launcher") return m.devices_client_launcher()
  const browser = [session.browser.name, session.browser.version]
    .filter((value) => value && value !== "unknown")
    .join(" ")
  return browser || m.devices_client_web()
}

const SessionRow = (props: {
  session: SessionView
  current: boolean
  disabled: boolean
  busy: boolean
  onRevoke: () => void
}) => (
  <div class="flex flex-col gap-3 rounded-xl bg-neutral-800/60 p-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex min-w-0 flex-col gap-1">
      <div class="flex flex-wrap items-center gap-2">
        <span class="truncate text-white font-medium">{sessionTitle(props.session)}</span>
        <Show when={props.current}>
          <span class="rounded-full bg-green-600/15 px-2 py-0.5 text-[11px] font-medium text-green-300">
            {m.devices_current_session()}
          </span>
        </Show>
      </div>
      <span class="text-xs text-white/50">
        {props.session.ip || "—"} · {m.devices_session_created({ date: formatDate(props.session.createdAt) })}
      </span>
      <span class="text-xs text-white/40">
        {m.devices_last_seen({ date: formatDate(props.session.lastSeen) })}
      </span>
    </div>
    <Show when={!props.current}>
      <Button
        type="button"
        size="sm"
        variant="destructive"
        class="h-8 shrink-0 px-3"
        disabled={props.disabled || props.busy}
        onClick={props.onRevoke}
      >
        {m.devices_session_revoke()}
      </Button>
    </Show>
  </div>
)

export const DevicesPanel = () => {
  const ctx = useCtx()
  const isOpen = useAtomAccessor($settings.isOpen)
  const devices = useAtomAccessor($devices.devices)
  const sessions = useAtomAccessor($devices.sessions)
  const currentDevice = useAtomAccessor($devices.currentDevice)
  const hasReauth = useAtomAccessor($devices.hasReauth)
  const reauthError = useAtomAccessor($devices.reauthError)
  const reauthExpires = useAtomAccessor($devices.reauthExpires)
  const fetchStatus = useAtomAccessor($devices.fetch.statusesAtom)
  const reauthStatus = useAtomAccessor($devices.reauth.statusesAtom)
  const approveStatus = useAtomAccessor($devices.approveDevice.statusesAtom)
  const revokeDeviceStatus = useAtomAccessor($devices.revokeDevice.statusesAtom)
  const revokeSessionStatus = useAtomAccessor($devices.revokeSession.statusesAtom)
  const revokeAllStatus = useAtomAccessor($devices.revokeAllSessions.statusesAtom)

  const [password, setPassword] = createSignal("")
  const [code, setCode] = createSignal("")

  createEffect(() => {
    if (!isOpen()) return
    $devices.fetch(ctx)
  })

  createEffect(() => {
    if (hasReauth()) {
      setPassword("")
      setCode("")
    }
  })

  const loading = () => fetchStatus()?.isPending ?? false
  const reauthPending = () => reauthStatus()?.isPending ?? false
  const mutating = () =>
    (approveStatus()?.isPending ?? false)
    || (revokeDeviceStatus()?.isPending ?? false)
    || (revokeSessionStatus()?.isPending ?? false)
    || (revokeAllStatus()?.isPending ?? false)

  const submitReauth = (event: SubmitEvent) => {
    event.preventDefault()
    if (password().trim().length === 0) return
    void $devices.reauth(ctx, { password: password(), code: code() })
  }

  return (
    <div class="flex flex-col gap-4 w-full">
      <p class="text-xs text-white/50">{m.devices_hint()}</p>

      <Show
        when={hasReauth()}
        fallback={(
          <form
            class="flex flex-col gap-3 rounded-xl bg-neutral-800/50 p-4 w-full"
            onSubmit={submitReauth}
          >
            <p class="text-sm text-white/70">{m.devices_reauth_hint()}</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              <TextField class="gap-1.5">
                <TextFieldLabel class="text-white/70">{m.auth_password()}</TextFieldLabel>
                <TextFieldInput
                  type="password"
                  autocomplete="current-password"
                  value={password()}
                  onInput={(event) => setPassword(event.currentTarget.value)}
                />
              </TextField>
              <TextField class="gap-1.5">
                <TextFieldLabel class="text-white/70">{m.devices_2fa_code()}</TextFieldLabel>
                <TextFieldInput
                  autocomplete="one-time-code"
                  placeholder={m.auth_2fa_code()}
                  value={code()}
                  maxLength={20}
                  onInput={(event) => setCode(event.currentTarget.value)}
                />
              </TextField>
            </div>
            <Show when={reauthError()}>
              <p class="text-xs text-red-400">{reauthError()}</p>
            </Show>
            <div>
              <Button
                type="submit"
                variant="success"
                class="h-10 px-4"
                disabled={reauthPending() || password().trim().length === 0}
              >
                {reauthPending() ? m.devices_reauth_pending() : m.devices_reauth_submit()}
              </Button>
            </div>
          </form>
        )}
      >
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-800/50 p-4">
          <p class="text-sm text-green-300">
            {m.devices_reauth_active({ time: formatTime(reauthExpires()) })}
          </p>
          <Button
            type="button"
            size="sm"
            class="h-8 px-3"
            onClick={() => $devices.clearReauth(ctx)}
          >
            {m.devices_reauth_lock()}
          </Button>
        </div>
      </Show>

      <div class="flex flex-col gap-2 w-full">
        <h3 class="text-white text-lg font-medium">{m.devices_devices()}</h3>
        <Show
          when={devices().length > 0}
          fallback={<p class="text-xs text-white/50">{loading() ? "…" : m.devices_empty()}</p>}
        >
          <div class="flex flex-col gap-2 w-full">
            <For each={devices()}>
              {(device) => (
                <DeviceRow
                  device={device}
                  current={currentDevice()?.deviceId === device.deviceId}
                  disabled={!hasReauth()}
                  busy={mutating()}
                  onApprove={() => $devices.approveDevice(ctx, device.id)}
                  onRevoke={() => $devices.revokeDevice(ctx, device.id)}
                />
              )}
            </For>
          </div>
        </Show>
      </div>

      <div class="flex flex-col gap-2 w-full">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-white text-lg font-medium">{m.devices_sessions()}</h3>
          <Show when={sessions().sessions.length > 1}>
            <Button
              type="button"
              size="sm"
              class="h-8 px-3"
              disabled={!hasReauth() || mutating()}
              onClick={() => $devices.revokeAllSessions(ctx)}
            >
              {m.devices_sessions_revoke_all()}
            </Button>
          </Show>
        </div>
        <Show
          when={sessions().sessions.length > 0}
          fallback={<p class="text-xs text-white/50">{loading() ? "…" : m.devices_sessions_empty()}</p>}
        >
          <div class="flex flex-col gap-2 w-full">
            <For each={sessions().sessions}>
              {(session) => (
                <SessionRow
                  session={session}
                  current={session.id === sessions().current}
                  disabled={!hasReauth()}
                  busy={mutating()}
                  onRevoke={() => $devices.revokeSession(ctx, session.id)}
                />
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  )
}
