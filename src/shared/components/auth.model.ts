import { reatomAsync, withErrorAtom, withStatusesAtom } from "@reatom/async";
import { action, atom } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { withReset } from "@reatom/lens"
import { invoke } from "@tauri-apps/api/core"
import { m } from "../../paraglide/messages"

type AuthVariant = "basic" | "qr" | "game";

type LoginOutcome =
  | { status: "session"; nickname: string; expiresAt: string; avatar?: string; debug?: boolean }
  | { status: "requires_2fa"; challenge: string };

export type AuthSession = {
  nickname: string,
  expiresAt: string,
  /** Absolute URL of the player head served by the API. */
  avatar?: string,
  /** Server-side switch: also enables launcher debug mode. */
  debug?: boolean,
}

const VARIANTS = [
  { title: m.auth_variant_basic(), origin: "basic", event: () => { } },
  { title: m.auth_variant_qr(), origin: "qr", event: () => { } },
  { title: m.auth_variant_game(), origin: "game", event: () => { } },
] as const

function persistSession(session: AuthSession) {
  localStorage.setItem("isAuthed", "true")
  localStorage.setItem("nickname", session.nickname)
  localStorage.setItem("avatar", session.avatar ?? "")
}

export function clearSession() {
  localStorage.removeItem("isAuthed")
  localStorage.removeItem("nickname")
  localStorage.removeItem("avatar")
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
    variants: () => VARIANTS,
    twoFactor: atom(null, `${name}.twoFactor`).pipe(
      withAssign((_, name) => ({
        challenge: atom<string | null>(null, `${name}.challenge`).pipe(withReset()),
        code: atom("", `${name}.code`).pipe(withReset()),
      }))
    )
  }))
)
$authState.variant.onChange((_ctx, data) => {
  const event = VARIANTS.find(d => d.origin === data)?.event
  event?.()
})

type BasicAuthMsg = { value: string, type?: "success" | "error" | "idle" }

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
              $auth.basic.msg(ctx, { value: m.auth_2fa_title(), type: "idle" })
              return null
            }

            const session: AuthSession = {
              nickname: outcome.nickname,
              expiresAt: outcome.expiresAt,
              avatar: outcome.avatar,
              debug: outcome.debug,
            }

            persistSession(session)
            $auth.basic.msg(ctx, { value: m.auth_entering(), type: "success" })
            window.location.href = "/"

            return session
          } catch (e) {
            const message = String(e)
            $auth.basic.msg(ctx, {
              value: message.includes("PASSWORD_OR_LOGIN_INCORRECT") || message.includes("NOT_EXISTS")
                ? m.auth_bad_credentials()
                : m.auth_failed({ error: message }),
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
            const session = await ctx.schedule(() =>
              invoke<AuthSession>("auth_login_2fa", { challenge, code })
            )

            persistSession(session)
            $auth.basic.msg(ctx, { value: m.auth_entering(), type: "success" })
            $authState.twoFactor.challenge.reset(ctx)
            $authState.twoFactor.code.reset(ctx)
            window.location.href = "/"

            return session
          } catch (e) {
            const message = String(e)
            $auth.basic.msg(ctx, {
              value: message.includes("TWO_FACTOR_INVALID")
                ? m.auth_2fa_invalid()
                : m.auth_failed({ error: message }),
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
