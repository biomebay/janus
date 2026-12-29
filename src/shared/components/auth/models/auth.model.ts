import { reatomAsync, withErrorAtom, withStatusesAtom } from "@reatom/async";
import { action, atom } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { withReset } from "@reatom/lens"
import { invoke } from "@tauri-apps/api/core"
import { createSignal } from "solid-js"
import { m } from "../../../../paraglide/messages"

type AuthVariant = "basic" | "qr";

type LoginOutcome =
  | { status: "session"; nickname: string; expiresAt: string; avatar?: string; debug?: boolean; deviceStatus?: string }
  | { status: "requires_2fa"; challenge: string };

export type AuthSession = {
  nickname: string,
  expiresAt: string,
  /** Absolute URL of the player head served by the API. */
  avatar?: string,
  debug?: boolean,
  deviceStatus?: string,
}

export type StoredSession = {
  authenticated: boolean
  nickname: string
  avatar: string
  deviceStatus: string
}

const EMPTY_SESSION: StoredSession = {
  authenticated: false,
  nickname: "",
  avatar: "",
  deviceStatus: "",
}

export function hasStoredSession() {
  return Boolean(localStorage.getItem("isAuthed"))
}

function readStoredSession(): StoredSession {
  return {
    authenticated: hasStoredSession(),
    nickname: localStorage.getItem("nickname") ?? "",
    avatar: localStorage.getItem("avatar") ?? "",
    deviceStatus: localStorage.getItem("deviceStatus") ?? "",
  }
}

/** Single reactive view of the locally cached session for UI components. */
export const [session, setSession] = createSignal<StoredSession>(readStoredSession())
export const deviceStatus = () => session().deviceStatus

export function persistSession(auth: AuthSession) {
  localStorage.setItem("isAuthed", "true")
  localStorage.setItem("nickname", auth.nickname)
  localStorage.setItem("avatar", auth.avatar ?? "")

  // Keep the last known status when the refresh could not reach the device
  // enrollment endpoint instead of hiding a pending banner on a hiccup.
  const nextDeviceStatus = auth.deviceStatus !== undefined
    ? auth.deviceStatus
    : session().deviceStatus

  if (auth.deviceStatus !== undefined) {
    localStorage.setItem("deviceStatus", auth.deviceStatus)
  }

  setSession({
    authenticated: true,
    nickname: auth.nickname,
    avatar: auth.avatar ?? "",
    deviceStatus: nextDeviceStatus,
  })
}

export function clearSession() {
  localStorage.removeItem("isAuthed")
  localStorage.removeItem("nickname")
  localStorage.removeItem("avatar")
  localStorage.removeItem("deviceStatus")
  setSession(EMPTY_SESSION)
}

/** Full reload is intentional: it resets Reatom state and all route screens. */
export function redirectToAuth() {
  if (window.location.pathname !== "/auth") {
    window.history.replaceState({}, "", "/auth")
    window.location.reload()
  }
}

const authErrorMessage = (error: unknown) => {
  const message = String(error)

  if (message.includes("PASSWORD_OR_LOGIN_INCORRECT") || message.includes("NOT_EXISTS")) {
    return m.auth_bad_credentials()
  }
  if (message.includes("TOO_MANY_REQUESTS")) return m.auth_too_many()
  if (message.includes("NETWORK")) return m.auth_network_error()

  return m.auth_failed({ error: message.replace(/^Error:\s*/, "") })
}

export const $authState = atom(null, "authState").pipe(
  withAssign((_, name) => ({
    variant: atom<AuthVariant>("basic", `${name}.variant`).pipe(
      withAssign((target, name) => ({
        select: action((ctx, next: AuthVariant) => {
          if (ctx.get(target) !== next) target(ctx, next);
        }, `${name}.select`)
      }))
    ),
    twoFactor: atom(null, `${name}.twoFactor`).pipe(
      withAssign((_, name) => ({
        challenge: atom<string | null>(null, `${name}.challenge`).pipe(withReset()),
        code: atom("", `${name}.code`).pipe(withReset()),
        rememberDevice: atom(false, `${name}.rememberDevice`).pipe(withReset()),
      }))
    )
  }))
)
export type BasicAuthMsg = { value: string, type?: "success" | "error" | "idle" }

export const $auth = atom(null, "auth").pipe(
  withAssign((_, name) => ({
    basic: atom(null, `${name}.basic`).pipe(
      withAssign((_, name) => ({
        validate: reatomAsync(async (ctx, pd: { nickname: string, password: string }) => {
          $auth.basic.msg(ctx, { value: m.auth_checking() })

          try {
            const outcome = await ctx.schedule(() =>
              invoke<LoginOutcome>("auth_login", { nickname: pd.nickname, password: pd.password })
            )

            if (outcome.status === "requires_2fa") {
              $authState.twoFactor.challenge(ctx, outcome.challenge)
              $auth.basic.msg(ctx, null)
              return null
            }

            const session: AuthSession = {
              nickname: outcome.nickname,
              expiresAt: outcome.expiresAt,
              avatar: outcome.avatar,
              debug: outcome.debug,
              deviceStatus: outcome.deviceStatus,
            }

            persistSession(session)
            $auth.basic.msg(ctx, { value: m.auth_entering(), type: "success" })
            window.location.href = "/"

            return session
          } catch (e) {
            $auth.basic.msg(ctx, {
              value: authErrorMessage(e),
              type: "error",
            })
            return null
          }
        }, `${name}.validate`).pipe(
          withStatusesAtom(),
          withErrorAtom()
        ),
        msg: atom<BasicAuthMsg | null>(null, `${name}.msg`).pipe(withReset()),
        twoFactor: reatomAsync(async (ctx) => {
          const challenge = ctx.get($authState.twoFactor.challenge)
          const code = ctx.get($authState.twoFactor.code).trim()

          if (!challenge || code.length < 6) return null

          try {
            const rememberDevice = ctx.get($authState.twoFactor.rememberDevice)
            const session = await ctx.schedule(() =>
              invoke<AuthSession>("auth_login_2fa", { challenge, code, rememberDevice })
            )

            persistSession(session)
            $auth.basic.msg(ctx, { value: m.auth_entering(), type: "success" })
            $authState.twoFactor.challenge.reset(ctx)
            $authState.twoFactor.code.reset(ctx)
            $authState.twoFactor.rememberDevice.reset(ctx)
            window.location.href = "/"

            return session
          } catch (e) {
            const message = String(e)
            $auth.basic.msg(ctx, {
              value: message.includes("TWO_FACTOR_INVALID")
                ? m.auth_2fa_invalid()
                : authErrorMessage(e),
              type: "error",
            })
            return null
          }
        }, `${name}.twoFactor`).pipe(
          withStatusesAtom(),
          withErrorAtom()
        ),
        restore: reatomAsync(async (ctx) => {
          const session = await ctx.schedule(() => invoke<AuthSession | null>("auth_validate"))

          if (!session) {
            clearSession()
            return null
          }

          persistSession(session)
          return session
        }, `${name}.restore`).pipe(
          withStatusesAtom()
        ),
      }))
    )
  }))
)
