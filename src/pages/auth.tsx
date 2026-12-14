import { Button } from "../shared/ui/button"
import { TextField, TextFieldInput, TextFieldLabel } from "../shared/ui/text-field"
import { Separator } from "../shared/ui/separator"
import { JSX, Show, Switch, Match } from "solid-js"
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

const authMessageRole = (msg: BasicAuthMsg) => msg.type === "error" ? "alert" : "status"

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
    <form onSubmit={handleSubmit} class="flex flex-col items-center gap-6 w-full">
      <div class="flex flex-col items-center gap-2 w-2/3">
        <p class="text-white text-2xl font-semibold leading-6 text-center">
          {m.auth_2fa_title()}
        </p>
        <p class="text-neutral-400 text-sm text-center leading-5">
          {m.auth_2fa_description()}
        </p>
      </div>
      <TextField class="w-2/3 gap-1.5">
        <TextFieldLabel class="text-neutral-300">
          {m.auth_2fa_code()}
        </TextFieldLabel>
        <TextFieldInput
          required
          autocomplete="one-time-code"
          placeholder={m.auth_2fa_placeholder()}
          value={code()}
          maxLength={20}
          onInput={(e) => $authState.twoFactor.code(ctx, e.currentTarget.value.replace(/[^A-Za-z0-9-]/g, "").toUpperCase().slice(0, 20))}
        />
      </TextField>
      <div class="flex flex-col w-full gap-3 items-center">
        <Button
          disabled={pending().isPending || code().length < 6}
          type="submit"
          variant="success"
          class="w-2/3 font-semibold"
        >
          {m.auth_2fa_submit()}
        </Button>
        <button
          type="button"
          onClick={back}
          class="text-sm text-neutral-400 hover:text-neutral-50 duration-150"
        >
          {m.auth_back()}
        </button>
        <Show when={basicMsg()}>
          {(msg) => (
            <Message
              class="text-sm text-center"
              role={authMessageRole(msg() as BasicAuthMsg)}
              title={(msg() as BasicAuthMsg).value}
              variant={(msg() as BasicAuthMsg).type ?? "idle"}
            />
          )}
        </Show>
      </div>
    </form>
  )
}

const AuthPasswordForm = () => {
  const ctx = useCtx();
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
    <form onSubmit={handleSubmit} class="flex flex-col items-center gap-6 w-full">
      <p class="text-white text-2xl font-semibold leading-6 text-center">
        {m.auth_title()}
      </p>
      <div class="flex flex-col items-center w-full gap-3">
        <TextField class="w-2/3 gap-1.5">
          <TextFieldLabel class="text-neutral-300">
            {m.auth_nickname()}
          </TextFieldLabel>
          <TextFieldInput
            required
            name="nickname"
            autocomplete="username"
            placeholder={m.auth_nickname_placeholder()}
          />
        </TextField>
        <TextField class="w-2/3 gap-1.5">
          <TextFieldLabel class="text-neutral-300">
            {m.auth_password()}
          </TextFieldLabel>
          <TextFieldInput
            required
            type="password"
            name="password"
            autocomplete="current-password"
            placeholder={m.auth_password_placeholder()}
          />
        </TextField>
      </div>
      <div class="flex flex-col w-full gap-3 items-center">
        <Button disabled={isDisabled().isPending} type="submit" variant="success" class="w-2/3 font-semibold">
          {m.auth_submit()}
        </Button>
        <Show when={basicMsg()}>
          {(msg) => (
            <Message
              class="text-sm text-center"
              role={authMessageRole(msg() as BasicAuthMsg)}
              title={(msg() as BasicAuthMsg).value}
              variant={(msg() as BasicAuthMsg).type ?? "idle"}
            />
          )}
        </Show>
      </div>
      <div class="flex flex-col w-2/3 gap-3 items-center">
        <div class="flex items-center w-full gap-3">
          <Separator class="flex-1" />
          <span class="shrink-0 text-xs font-medium uppercase tracking-wide text-neutral-500">
            {m.auth_other_methods()}
          </span>
          <Separator class="flex-1" />
        </div>
        <Button
          type="button"
          variant="outline"
          class="w-full font-medium"
          onClick={() => $authState.variant.select(ctx, "qr")}
        >
          {m.auth_slot_qr()}
        </Button>
      </div>
    </form>
  )
}

const AuthBasicForm = () => {
  const challenge = useAtomAccessor($authState.twoFactor.challenge);

  return (
    <Show when={challenge()} fallback={<AuthPasswordForm />}>
      <AuthTwoFactorForm />
    </Show>
  )
}

const AuthMethodPlaceholder = (props: {
  title: string;
  description: string;
  children: JSX.Element;
}) => {
  const ctx = useCtx();

  return (
    <div class="flex flex-col items-center gap-6 w-full">
      <p class="text-white text-2xl font-semibold leading-6 text-center">
        {props.title}
      </p>
      <div class="flex flex-col items-center gap-4 w-2/3">
        {props.children}
        <p class="text-neutral-400 text-sm leading-5 text-center">
          {props.description}
        </p>
      </div>
      <Button
        type="button"
        variant="secondary"
        class="w-2/3 font-medium"
        onClick={() => $authState.variant.select(ctx, "basic")}
      >
        {m.auth_back()}
      </Button>
    </div>
  )
}

const AuthQR = () => (
  <AuthMethodPlaceholder title={m.auth_qr_title()} description={m.auth_qr_soon()}>
    <div class="w-36 h-36 bg-white/5 border border-dashed border-white/25 rounded-xl flex items-center justify-center">
      <span class="text-neutral-500 text-sm font-semibold tracking-widest">QR</span>
    </div>
  </AuthMethodPlaceholder>
)

export const Auth = () => {
  const variant = useAtomAccessor($authState.variant)

  return (
    <div data-tauri-drag-region class="relative flex h-full w-full flex-col">
      <Background imgUrl={BASE_BACKGROUND_IMG} />
      {/* No MainLayout on this route, so the window controls live here. */}
      <AppHeader minimal />
      <div class="relative z-2 flex min-h-0 flex-1 items-center justify-center px-4 py-6">
        <div class="flex w-[50%] flex-col items-center gap-8 rounded-xl bg-neutral-900 px-4 py-8">
          <Switch>
            <Match when={variant() === 'basic'}>
              <AuthBasicForm />
            </Match>
            <Match when={variant() === 'qr'}>
              <AuthQR />
            </Match>
          </Switch>
        </div>
      </div>
    </div>
  )
}
