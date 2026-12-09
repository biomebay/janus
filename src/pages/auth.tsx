import { Button } from "../shared/ui/button"
import { TextField, TextFieldInput } from "../shared/ui/text-field"
import { Separator } from "../shared/ui/separator"
import { For, JSX, Show, Switch, Match } from "solid-js"
import { useCtx } from "@reatom/npm-solid-js"
import { $auth, $authState } from "../shared/components/auth.model"
import { Message } from "../shared/ui/message"
import { BASE_BACKGROUND_IMG } from "../shared/const"
import { Background } from "../shared/ui/background"
import { useAtomAccessor } from "../shared/lib/utils"
import { m } from "../paraglide/messages"
import { AppHeader } from "../shared/components/header"

interface AuthFormElements extends HTMLFormControlsCollection {
  nickname: HTMLInputElement;
  password: HTMLInputElement;
}

interface AuthFormElement extends HTMLFormElement {
  readonly elements: AuthFormElements;
}

type BasicAuthMsg = { value: string, type?: "success" | "error" | "idle" }

const AuthTwoFactorForm = () => {
  const ctx = useCtx();
  const code = useAtomAccessor($authState.twoFactor.code);
  const pending = useAtomAccessor($auth.basic.twoFactor.statusesAtom);
  const basicMsg = useAtomAccessor($auth.basic.msg);

  const handleSubmit: JSX.EventHandler<HTMLFormElement, SubmitEvent> = (e) => {
    e.preventDefault()
    $auth.basic.twoFactor(ctx)
  }

  const back = () => {
    $authState.twoFactor.challenge.reset(ctx)
    $authState.twoFactor.code.reset(ctx)
    $auth.basic.msg(ctx, null)
  }

  return (
    <form onSubmit={handleSubmit} class="flex flex-col items-center gap-8 w-full">
      <p class="text-white text-2xl font-semibold leading-6 text-center">
        {m.auth_2fa_title()}
      </p>
      <p class="text-neutral-400 text-sm text-center max-w-2/3">
        {m.auth_2fa_description()}
      </p>
      <TextField class="w-2/3">
        <TextFieldInput
          required
          autocomplete="one-time-code"
          placeholder={m.auth_2fa_code()}
          value={code()}
          maxLength={20}
          onInput={(e) => $authState.twoFactor.code(ctx, e.currentTarget.value.replace(/[^A-Za-z0-9-]/g, "").toUpperCase().slice(0, 20))}
        />
      </TextField>
      <div class="flex flex-col w-full gap-2 items-center">
        <Button
          disabled={pending().isPending || code().length < 6}
          type="submit"
          variant="success"
          class="w-2/3"
        >
          {m.auth_2fa_submit()}
        </Button>
        <button
          type="button"
          onClick={back}
          class="text-sm text-neutral-400 hover:text-neutral-50 duration-150"
        >
          {m.auth_2fa_back()}
        </button>
        <Show when={basicMsg()}>
          {(msg) => (
            <Message
              title={(msg() as BasicAuthMsg).value}
              variant={(msg() as BasicAuthMsg).type ?? "idle"}
            />
          )}
        </Show>
      </div>
    </form>
  )
}

const AuthBasicForm = () => {
  const ctx = useCtx();
  const challenge = useAtomAccessor($authState.twoFactor.challenge);

  if (challenge()) return <AuthTwoFactorForm />

  const isDisabled = useAtomAccessor($auth.basic.validate.statusesAtom)
  const basicMsg = useAtomAccessor($auth.basic.msg);

  const handleSubmit: JSX.EventHandler<HTMLFormElement, SubmitEvent> = (e) => {
    e.preventDefault()

    const form = e.currentTarget as AuthFormElement
    $auth.basic.validate(ctx, {
      nickname: form.elements.nickname.value,
      password: form.elements.password.value
    })
  }

  return (
    <form onSubmit={handleSubmit} class="flex flex-col items-center gap-8 w-full">
      <p class="text-white text-2xl font-semibold leading-6 text-center">
        {m.auth_title()}
      </p>
      <div class="flex flex-col items-center w-full gap-2">
        <TextField class="w-2/3">
          <TextFieldInput
            required
            name="nickname"
            autocomplete="username"
            placeholder={m.auth_nickname()}
          />
        </TextField>
        <TextField class="w-2/3">
          <TextFieldInput
            required
            type="password"
            name="password"
            autocomplete="current-password"
            placeholder={m.auth_password()}
          />
        </TextField>
      </div>
      <div class="flex flex-col w-full gap-2 items-center">
        <Button disabled={isDisabled().isPending} type="submit" variant="success" class="w-2/3">
          {m.auth_submit()}
        </Button>
        <Show when={basicMsg()}>
          {(msg) => (
            <Message
              title={(msg() as BasicAuthMsg).value}
              variant={(msg() as BasicAuthMsg).type ?? "idle"}
            />
          )}
        </Show>
      </div>
    </form>
  )
}


const AuthVariants = () => {
  const ctx = useCtx();
  const currentVariant = useAtomAccessor($authState.variant)
  const variants = $authState.variants()

  if (variants.length <= 1) return null

  return (
    <div class="flex flex-col w-full gap-2 items-center">
      <div class="flex items-center justify-between w-2/3 *:w-1/3!">
        <Separator />
        <p class="text-neutral-300 text-[14px] w-full text-center leading-5 text-nowrap">
          {m.auth_also()}
        </p>
        <Separator />
      </div>
      <div class="flex flex-col w-2/3 items-center">
        <div class="grid grid-cols-2 auto-rows-auto w-full gap-2">
          <For each={variants}>
            {(variant) => (
              <Show when={variant.origin !== currentVariant()}>
                <Button onClick={() => $authState.variant.select(ctx, variant.origin)}>
                  {variant.title}
                </Button>
              </Show>
            )}
          </For>
        </div>
      </div>
    </div>
  )
}

/* Placeholders: the flows are not implemented yet, no fake data is rendered. */
const AuthQR = () => (
  <div class="flex flex-col items-center gap-4 w-full">
    <div class="w-36 h-36 bg-white/10 border border-dashed border-white/30 rounded-xl flex items-center justify-center">
      <span class="text-neutral-400 text-[13px]">QR</span>
    </div>
    <span class="text-center text-neutral-400 text-[14px] leading-5">
      {m.auth_qr_soon()}
    </span>
  </div>
)

const AuthGame = () => (
  <div class="flex flex-col items-center gap-4 w-full">
    <p class="text-white leading-6 text-center text-lg">
      {m.auth_game_soon()}
    </p>
    <TextField class="w-2/3">
      <TextFieldInput placeholder={m.auth_code()} disabled />
    </TextField>
    <Button class="w-2/3" disabled>
      {m.auth_send_code()}
    </Button>
  </div>
)

export const Auth = () => {
  const variant = useAtomAccessor($authState.variant)

  return (
    <div data-tauri-drag-region class="relative flex h-full w-full flex-col">
      <Background imgUrl={BASE_BACKGROUND_IMG} />
      {/* No MainLayout on this route, so the window controls live here. */}
      <AppHeader minimal />
      <div class="relative z-2 flex min-h-0 flex-1 items-center justify-center px-4 py-6">
        <div class="flex w-[50%] flex-col items-center gap-8 rounded-xl bg-neutral-900 px-4 py-10">
          <Switch fallback={<div>{m.auth_variant_missing()}</div>}>
            <Match when={variant() === 'basic'}>
              <AuthBasicForm />
            </Match>
            <Match when={variant() === 'qr'}>
              <AuthQR />
            </Match>
            <Match when={variant() === 'game'}>
              <AuthGame />
            </Match>
          </Switch>
          <AuthVariants />
        </div>
      </div>
    </div>
  )
}
