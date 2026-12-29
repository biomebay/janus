import { Button } from "../../../ui/button"
import { TextField, TextFieldInput, TextFieldLabel } from "../../../ui/text-field"
import { Separator } from "../../../ui/separator"
import { createMemo, JSX, onCleanup, onMount, Show, Switch, Match } from "solid-js"
import { useCtx } from "@reatom/npm-solid-js"
import { $auth, $authState, type BasicAuthMsg } from "../models/auth.model"
import { $qr } from "../models/qr.model"
import { encode } from "uqr"
import { Message } from "../../../ui/message"
import { BASE_BACKGROUND_IMG } from "../../../const"
import { Background } from "../../../ui/background"
import { useAtomAccessor } from "../../../lib/utils"
import { m } from "../../../../paraglide/messages"
import { AppHeader } from "../../app/components/header"

const authMessageRole = (msg: BasicAuthMsg) => msg.type === "error" ? "alert" : "status"

const AuthMessage = () => {
  const msg = useAtomAccessor($auth.basic.msg)

  return (
    <Show when={msg()}>
      {(value) => (
        <Message
          class="text-sm text-center"
          role={authMessageRole(value())}
          title={value().value}
          variant={value().type ?? "idle"}
        />
      )}
    </Show>
  )
}

const AuthTwoFactorForm = () => {
  const ctx = useCtx();
  const code = useAtomAccessor($authState.twoFactor.code);
  const rememberDevice = useAtomAccessor($authState.twoFactor.rememberDevice);
  const pending = useAtomAccessor($auth.basic.twoFactor.statusesAtom);

  const handleSubmit: JSX.EventHandler<HTMLFormElement, SubmitEvent> = (e) => {
    e.preventDefault()
    $auth.basic.twoFactor(ctx)
  }

  const back = () => {
    $authState.twoFactor.challenge.reset(ctx)
    $authState.twoFactor.code.reset(ctx)
    $authState.twoFactor.rememberDevice.reset(ctx)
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
      <label class="flex items-center gap-2 text-sm text-neutral-300">
        <input
          type="checkbox"
          checked={rememberDevice()}
          onChange={(e) => $authState.twoFactor.rememberDevice(ctx, e.currentTarget.checked)}
          class="size-4 accent-green-500"
        />
        {m.auth_2fa_remember_device()}
      </label>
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
        <AuthMessage />
      </div>
    </form>
  )
}

const AuthPasswordForm = () => {
  const ctx = useCtx();
  const isDisabled = useAtomAccessor($auth.basic.validate.statusesAtom)

  const handleSubmit: JSX.EventHandler<HTMLFormElement, SubmitEvent> = (e) => {
    e.preventDefault()

    const data = new FormData(e.currentTarget)
    $auth.basic.validate(ctx, {
      nickname: String(data.get("nickname") ?? ""),
      password: String(data.get("password") ?? ""),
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
        <AuthMessage />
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

const QrMatrix = (props: { text: string }) => {
  const matrix = createMemo(() => {
    const { data } = encode(props.text, { ecc: "M", border: 2 })
    let path = ""
    for (let y = 0; y < data.length; y += 1) {
      for (let x = 0; x < data.length; x += 1) {
        if (data[y]?.[x]) path += `M${x} ${y}h1v1h-1z`
      }
    }
    return { size: data.length, path }
  })

  return (
    <svg
      viewBox={`0 0 ${matrix().size} ${matrix().size}`}
      class="size-full"
      shape-rendering="crispEdges"
      role="img"
      aria-label={m.auth_qr_title()}
    >
      <rect width={matrix().size} height={matrix().size} fill="#fff" />
      <path d={matrix().path} fill="#000" />
    </svg>
  )
}

const AuthQR = () => {
  const ctx = useCtx()
  const status = useAtomAccessor($qr.status)
  const url = useAtomAccessor($qr.url)

  onMount(() => {
    $qr.start(ctx)
  })

  onCleanup(() => {
    $qr.cancel(ctx)
  })

  const hasQr = () => status() === "pending" && Boolean(url())

  return (
    <div class="flex flex-col items-center gap-6 w-full">
      <p class="text-white text-2xl font-semibold leading-6 text-center">
        {m.auth_qr_title()}
      </p>
      <div class="flex flex-col items-center gap-4 w-2/3">
        <div
          class="flex size-52 items-center justify-center rounded-2xl"
          classList={{
            "bg-white p-2": hasQr(),
            "border border-dashed border-white/25 bg-white/5 p-4 text-center": !hasQr(),
          }}
        >
          <Show
            when={hasQr() ? url() : null}
            fallback={(
              <span class="text-neutral-400 text-sm leading-5">
                {status() === "loading"
                  ? m.auth_qr_loading()
                  : status() === "expired"
                    ? m.auth_qr_expired()
                    : m.auth_qr_error()}
              </span>
            )}
          >
            {(value) => <QrMatrix text={value()} />}
          </Show>
        </div>
        <p class="text-neutral-400 text-sm leading-5 text-center">
          {m.auth_qr_hint()}
        </p>
        <Show when={status() === "pending"}>
          <p class="text-sm text-neutral-300 text-center">{m.auth_qr_waiting()}</p>
        </Show>
        <Show when={status() === "expired" || status() === "error"}>
          <Button
            type="button"
            variant="success"
            class="w-full font-semibold"
            onClick={() => $qr.start(ctx)}
          >
            {m.auth_qr_refresh()}
          </Button>
        </Show>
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
