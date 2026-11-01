import { reatomAsync, withErrorAtom, withStatusesAtom } from "@reatom/async";
import { action, atom } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { withReset } from "@reatom/lens"
import { invoke } from "@tauri-apps/api/core"
import { m } from "../../paraglide/messages"

type AuthVariant = "basic" | "qr" | "game";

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
    variants: () => VARIANTS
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
            const session = await ctx.schedule(() =>
              invoke<AuthSession>("auth_login", { nickname: pd.nickname, password: pd.password })
            )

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
