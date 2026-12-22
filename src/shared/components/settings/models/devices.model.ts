import { reatomAsync, withStatusesAtom } from "@reatom/async"
import { action, atom, type Ctx } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { m } from "../../../../paraglide/messages"

export type DeviceView = {
  id: string,
  deviceId: string,
  name: string,
  platform: string,
  osVersion: string | null,
  launcherVersion: string | null,
  status: "active" | "pending" | "revoked" | string,
  createdAt: string,
  lastSeenAt: string | null,
  lastIp: string | null,
  approvedAt: string | null,
  revokedAt: string | null,
}

export type SessionView = {
  id: string,
  nickname: string,
  ip: string,
  createdAt: string,
  lastSeen: string,
  newDevice: boolean,
  browser: { name: string, version: string },
  os: { name: string | null, versionName: string | null },
  platform: { type: string | null },
  client: string | null,
}

export type LauncherSessions = {
  current: string,
  sessions: SessionView[],
}

export type CurrentDevice = {
  deviceId: string,
  name: string,
  status: string,
} | null

export type ReauthResult = {
  token: string,
  expiresAt: number,
}

const reauthTokenAtom = atom<string | null>(null, "devices.reauthToken")
const reauthExpiresAtom = atom<number>(0, "devices.reauthExpires")

const hasReauthAtom = atom((ctx) => {
  const token = ctx.spy(reauthTokenAtom)
  const expiresAt = ctx.spy(reauthExpiresAtom)
  return Boolean(token) && expiresAt > Date.now()
}, "devices.hasReauth")

const clearReauth = action((ctx) => {
  reauthTokenAtom(ctx, null)
  reauthExpiresAtom(ctx, 0)
}, "devices.clearReauth")

export const reauthErrorText = (error: unknown) => {
  const message = String(error)

  if (message.includes("TWO_FACTOR_REQUIRED")) return m.devices_err_2fa_required()
  if (message.includes("TWO_FACTOR_INVALID")) return m.devices_err_2fa_invalid()
  if (message.includes("PASSWORD_OR_LOGIN_INCORRECT")) return m.devices_err_password()
  if (message.includes("TOO_MANY_REQUESTS")) return m.devices_err_too_many()
  if (message.includes("SESSION_EXPIRED") || message.includes("LAUNCHER_SESSION_REQUIRED")) {
    return m.devices_err_session()
  }

  return m.devices_err_generic({ error: message.replace(/^Error:\s*/, "") })
}

const handleMutationError = (ctx: Ctx, error: unknown) => {
  const message = String(error)

  if (message.includes("REAUTH_REQUIRED")) {
    clearReauth(ctx)
    toast.error(m.devices_reauth_required())
    return
  }

  toast.error(reauthErrorText(error))
}

export const $devices = atom(null, "devices").pipe(
  withAssign((_, name) => ({
    devices: atom<DeviceView[]>([], "devices.list"),
    sessions: atom<LauncherSessions>({ current: "", sessions: [] }, "devices.sessions"),
    currentDevice: atom<CurrentDevice>(null, "devices.current"),
    reauthToken: reauthTokenAtom,
    reauthExpires: reauthExpiresAtom,
    reauthError: atom<string | null>(null, "devices.reauthError"),
    hasReauth: hasReauthAtom,
    clearReauth,
    fetch: reatomAsync(async (ctx) => {
      const result = await ctx.schedule(() =>
        Promise.all([
          invoke<DeviceView[]>("account_devices"),
          invoke<LauncherSessions>("account_sessions"),
          invoke<CurrentDevice>("device_info"),
        ])
      )

      $devices.devices(ctx, result[0])
      $devices.sessions(ctx, result[1])
      $devices.currentDevice(ctx, result[2])

      return result
    }, {
      name: `${name}.fetch`,
      onReject: (ctx, error) => handleMutationError(ctx, error),
    }).pipe(
      withStatusesAtom()
    ),
    reauth: reatomAsync(async (ctx, arg: { password: string, code: string }) => {
      $devices.reauthError(ctx, null)
      const result = await ctx.schedule(() =>
        invoke<ReauthResult>("account_reauth", {
          password: arg.password,
          code: arg.code.trim() || null,
        })
      )

      reauthTokenAtom(ctx, result.token)
      reauthExpiresAtom(ctx, result.expiresAt)

      toast.success(m.devices_reauth_done())

      return result
    }, {
      name: `${name}.reauth`,
      onReject: (ctx, error) => $devices.reauthError(ctx, reauthErrorText(error)),
    }).pipe(
      withStatusesAtom()
    ),
    approveDevice: reatomAsync(async (ctx, id: string) => {
      const reauth = ctx.get(reauthTokenAtom) ?? ""
      const device = await ctx.schedule(() =>
        invoke<DeviceView>("account_approve_device", { id, reauth })
      )

      const list = await ctx.schedule(() => invoke<DeviceView[]>("account_devices"))
      $devices.devices(ctx, list)

      toast.success(m.devices_approved({ name: device.name }))

      return device
    }, {
      name: `${name}.approveDevice`,
      onReject: (ctx, error) => handleMutationError(ctx, error),
    }).pipe(
      withStatusesAtom()
    ),
    revokeDevice: reatomAsync(async (ctx, id: string) => {
      const reauth = ctx.get(reauthTokenAtom) ?? ""
      const device = await ctx.schedule(() =>
        invoke<DeviceView>("account_revoke_device", { id, reauth })
      )

      const list = await ctx.schedule(() => invoke<DeviceView[]>("account_devices"))
      $devices.devices(ctx, list)

      toast.success(m.devices_revoked({ name: device.name }))

      return device
    }, {
      name: `${name}.revokeDevice`,
      onReject: (ctx, error) => handleMutationError(ctx, error),
    }).pipe(
      withStatusesAtom()
    ),
    revokeSession: reatomAsync(async (ctx, id: string) => {
      const reauth = ctx.get(reauthTokenAtom) ?? ""
      await ctx.schedule(() =>
        invoke("account_revoke_session", { id, reauth })
      )

      const sessions = await ctx.schedule(() => invoke<LauncherSessions>("account_sessions"))
      $devices.sessions(ctx, sessions)

      toast.success(m.devices_session_revoked())
    }, {
      name: `${name}.revokeSession`,
      onReject: (ctx, error) => handleMutationError(ctx, error),
    }).pipe(
      withStatusesAtom()
    ),
    revokeAllSessions: reatomAsync(async (ctx) => {
      const reauth = ctx.get(reauthTokenAtom) ?? ""
      const result = await ctx.schedule(() =>
        invoke<{ removed: number }>("account_revoke_all_sessions", { reauth })
      )

      const sessions = await ctx.schedule(() => invoke<LauncherSessions>("account_sessions"))
      $devices.sessions(ctx, sessions)

      toast.success(m.devices_sessions_revoked({ count: result.removed }))

      return result
    }, {
      name: `${name}.revokeAllSessions`,
      onReject: (ctx, error) => handleMutationError(ctx, error),
    }).pipe(
      withStatusesAtom()
    ),
  }))
)