import { useCtx } from "@reatom/npm-solid-js"
import { $appearance } from "./appearance.model"
import { $appState } from "../app.model"
import { PackChip } from "./pack"
import { Drawer, DrawerContent, DrawerTrigger } from "../ui/drawer"
import { Label } from "../ui/label"
import { Separator } from "../ui/separator"
import { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack } from "../ui/slider"
import { Component, createSignal, For, JSX, onMount, Show, splitProps } from "solid-js"
import { $settings, openSettingsPage, SYSTEM_EVENTS } from "./settings.model"
import { $content, $disk, $dwnld, $game, $prefetch, $serverStatus } from "./main.model"
import { m } from "../../paraglide/messages"
import { getLocale, setLocale } from "../../paraglide/runtime"
import { Button } from "../ui/button"
import { tv, VariantProps } from "tailwind-variants"
import { cn } from "../lib/cn"
import { atom } from "@reatom/core"
import { useAtomAccessor } from "../lib/utils"
import { toast } from "solid-sonner"
import { formatBytes } from "../lib/format"

type SelectTargetButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> &
VariantProps<typeof selectTargetButtonVariants> & {
  children?: JSX.Element;
};

const selectTargetButtonVariants = tv({
  base: `flex border-2 items-center bg-neutral-600 w-16 h-16 overflow-hidden rounded-xl`,
  variants: {
    variant: {
      default: "border-transparent",
      active: "border-white/80"
    }
  },
  defaultVariants: {
    variant: "default"
  }
})

const SelectTargetButton: Component<SelectTargetButtonProps> = (props) => {
  const [local, others] = splitProps(props, ["class", "children", "variant"]);

  return (
    <button
      {...others}
      class={cn(selectTargetButtonVariants({ variant: local.variant }), local.class)}
    >
      {local.children}
    </button>
  )
}

const $bgIsActive = (id: number) => atom((ctx) => ctx.spy($appearance.bgImg).id === id)

/** Settings are grouped, not a flat list: a title and a rule per category. */
const Category: Component<{ title: string, children: JSX.Element }> = (props) => (
  <section class="flex flex-col gap-4 w-full">
    <div class="flex items-center gap-4 w-full">
      <Label class="text-white/60 text-sm font-semibold uppercase tracking-wide whitespace-nowrap">
        {props.title}
      </Label>
      <Separator />
    </div>
    <div class="flex flex-col gap-6 w-full">
      {props.children}
    </div>
  </section>
)

const PASSWORD_ERRORS: Record<string, string> = {
  PASSWORD_OR_LOGIN_INCORRECT: m.settings_password_wrong(),
  PASSWORD_IS_UNSAFE: m.settings_password_unsafe(),
  UNAUTHORIZED: m.settings_password_failed(),
}

const PasswordChange = () => {
  const ctx = useCtx()
  const statuses = useAtomAccessor($settings.changePassword.statusesAtom)
  const [current, setCurrent] = createSignal("")
  const [next, setNext] = createSignal("")
  const [repeat, setRepeat] = createSignal("")

  const submit = async (event: Event) => {
    event.preventDefault()

    const currentPass = current()
    const newPass = next()

    if (newPass.length < 8 || newPass.length > 32) {
      toast.error(m.settings_password_short())
      return
    }

    if (currentPass === newPass) {
      toast.error(m.settings_password_same())
      return
    }

    if (newPass !== repeat()) {
      toast.error(m.settings_password_mismatch())
      return
    }

    try {
      await $settings.changePassword(ctx, { currentPass, newPass })
      setCurrent("")
      setNext("")
      setRepeat("")
      toast.success(m.settings_password_changed())
    } catch (error) {
      const code = String(error)
      toast.error(PASSWORD_ERRORS[code] ?? m.settings_password_failed())
    }
  }

  const field = (
    value: () => string,
    setter: (value: string) => void,
    placeholder: string,
  ) => (
    <input
      type="password"
      autocomplete="new-password"
      class="flex-1 bg-neutral-700 rounded-xl px-3 py-2 text-white text-sm outline-none"
      placeholder={placeholder}
      value={value()}
      onInput={(e) => setter(e.currentTarget.value)}
    />
  )

  return (
    <form class="flex flex-col gap-3 w-full" onSubmit={submit}>
      {field(current, setCurrent, m.settings_password_current())}
      {field(next, setNext, m.settings_password_new())}
      {field(repeat, setRepeat, m.settings_password_repeat())}
      <Button
        class="h-10 px-4 self-end"
        type="submit"
        disabled={statuses().isPending}
      >
        {m.settings_password_submit()}
      </Button>
    </form>
  )
}

const Account = () => {
  const ctx = useCtx()
  const nickname = localStorage.getItem("nickname") ?? ""
  const avatar = localStorage.getItem("avatar") ?? ""

  return (
    <>
      <div class="flex items-center gap-3 w-full">
        <Show
          when={avatar}
          fallback={
            <div class="size-12 rounded-xl bg-neutral-600 flex items-center justify-center text-lg font-semibold uppercase">
              {nickname.slice(0, 1) || "?"}
            </div>
          }
        >
          <img src={avatar} alt="" class="size-12 rounded-xl object-cover" />
        </Show>
        <div class="flex flex-col">
          <p class="text-white text-xl font-medium leading-6">{nickname || "—"}</p>
        </div>
      </div>
      <div class="flex items-center justify-between w-full">
        <p class="text-white text-xl font-medium">{m.settings_password()}</p>
        <Button class="h-9 px-4" onClick={() => openSettingsPage(ctx, "password")}>
          {m.settings_password_submit()}
        </Button>
      </div>
    </>
  )
}

/** One nested page inside the settings drawer, with its own header. */
const NestedPageHeader: Component<{ title: string, onBack: () => void }> = (props) => (
  <div class="flex items-center gap-4 w-full">
    <Button class="h-9 px-4" onClick={props.onBack}>
      {m.nav_back()}
    </Button>
    <p class="text-white text-xl font-medium">{props.title}</p>
  </div>
)

const DiskRow = (props: { label: string, value: number }) => (
  <div class="flex items-center justify-between w-full text-sm">
    <span class="text-white/60">{props.label}</span>
    <span class="text-white">{formatBytes(props.value)}</span>
  </div>
)

const DiskPanel = () => {
  const ctx = useCtx()
  const usage = useAtomAccessor($disk.usage.dataAtom)
  const usageStatus = useAtomAccessor($disk.usage.statusesAtom)
  const cleanupStatus = useAtomAccessor($disk.cleanup.statusesAtom)

  onMount(() => $disk.usage(ctx))

  const loading = () => usageStatus()?.isPending ?? false
  const cleaning = () => cleanupStatus()?.isPending ?? false

  return (
    <div class="flex flex-col gap-3 w-full">
      <Show when={usage()} fallback={<p class="text-sm text-white/50">{loading() ? "…" : "—"}</p>}>
        {(data) => (
          <div class="flex flex-col gap-1 w-full rounded-xl bg-neutral-800/50 p-3">
            <DiskRow label={m.settings_category_total()} value={data().total} />
            <DiskRow label={m.settings_disk_runtimes()} value={data().runtimes} />
            <DiskRow label={m.settings_assets()} value={data().assets} />
            <DiskRow label={m.settings_libraries()} value={data().libraries} />
            <DiskRow label={m.settings_disk_mods()} value={data().mods} />
            <DiskRow label={m.settings_java()} value={data().java} />
            <DiskRow label={m.settings_disk_packs()} value={data().packs} />
          </div>
        )}
      </Show>
      <div class="flex gap-2">
        <Button class="h-10 px-4" disabled={loading() || cleaning()} onClick={() => $disk.usage(ctx)}>
          {m.settings_disk_refresh()}
        </Button>
        <Button class="h-10 px-4" disabled={loading() || cleaning()} onClick={() => $disk.cleanup(ctx)}>
          {m.settings_disk_cleanup()}
        </Button>
      </div>
      <p class="text-xs text-white/50">{m.settings_disk_hint()}</p>
    </div>
  )
}

export const Settings = () => {
  const ctx = useCtx()
  const backgrounds = useAtomAccessor($settings.background.fetch.dataAtom)
  const isOpen = useAtomAccessor($settings.isOpen);
  const version = useAtomAccessor($appState.version)
  const channel = useAtomAccessor($appState.channel)
  const ram = useAtomAccessor($settings.ram);
  const gameDir = useAtomAccessor($settings.gameDir);
  const javaPath = useAtomAccessor($settings.javaPath);
  const debug = useAtomAccessor($settings.debug);
  const gamePid = useAtomAccessor($game.pid);
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom);
  const bundles = useAtomAccessor($content.bundles);
  const page = useAtomAccessor($settings.page)
  const launching = useAtomAccessor($dwnld.isActive)
  const prefetchStates = useAtomAccessor($prefetch.states)

  // The game directory and JVM cannot change while files are being installed
  // or a launch is being prepared.
  const pathsLocked = () =>
    launching() || Object.values(prefetchStates()).some((state) => state.running)

  return (
    <Drawer side="top" open={isOpen()} onOpenChange={v => $settings.isOpen(ctx, v)}>
      <DrawerTrigger class="z-60 relative pointer-events-auto">
        <div class='flex bg-white/10 h-8 rounded-xl hover:bg-white/20 px-3 py-1 cursor-pointer'>
          <p class="leading-6 select-none text-base font-semibold text-white">
            {isOpen() ? m.nav_back() : m.nav_settings()}
          </p>
        </div>
      </DrawerTrigger>
      <DrawerContent withResizer={false} class="flex h-dvh w-full overflow-y-auto pt-24 pb-10">
        <div class="m-auto flex flex-col items-center gap-8 w-[60%]">
          <Show when={page() === "password"}>
            <div class="flex flex-col gap-4 w-full">
              <NestedPageHeader
                title={m.settings_password()}
                onBack={() => openSettingsPage(ctx, "root")}
              />
              <Separator />
              <PasswordChange />
            </div>
          </Show>
          <Show when={page() === "root"}>
          <Category title={m.settings_category_account()}>
            <Account />
          </Category>
          <Category title={m.settings_category_game()}>
            <div class="flex flex-col gap-2 w-full">
              <div class="flex flex-col items-center w-full">
                <Slider
                  class="flex flex-col gap-3 px-2 items-center w-full"
                  minValue={1 * 1024}
                  maxValue={16 * 1024}
                  value={[ram()]}
                  step={1024 / 4}
                  onChange={v => $settings.ram(ctx, v[0])}
                >
                  <SliderTrack>
                    <SliderFill />
                    <SliderThumb />
                  </SliderTrack>
                  <div class="flex items-center w-full justify-between">
                    <SliderLabel as="p" class="text-white text-xl font-medium">
                      {m.settings_ram()}
                    </SliderLabel>
                    <p>{m.unit_mb({ value: ram() })}</p>
                  </div>
                </Slider>
              </div>
              <div class="flex flex-col gap-2 w-full pt-4">
                <div class="flex items-center w-full justify-between gap-2">
                  <p class="text-white text-xl font-medium">{m.settings_game_dir()}</p>
                  <Button class="h-9 px-4" disabled={pathsLocked()} onClick={() => $settings.gameDirOpen(ctx)}>
                    {m.settings_open()}
                  </Button>
                </div>
                <div class="flex gap-2 w-full">
                  <input
                    class="flex-1 bg-neutral-700 rounded-xl px-3 py-2 text-white text-sm outline-none disabled:opacity-50"
                    value={gameDir()}
                    disabled={pathsLocked()}
                    spellcheck={false}
                    onInput={(e) => $settings.gameDir(ctx, e.currentTarget.value)}
                  />
                  <Button class="h-10 px-4" disabled={pathsLocked()} onClick={() => $settings.gameDirSet(ctx, gameDir())}>
                    {m.settings_save()}
                  </Button>
                </div>
              </div>
              <div class="flex flex-col gap-2 w-full pt-4">
                <p class="text-white text-xl font-medium">{m.settings_java()}</p>
                <div class="flex gap-2 w-full">
                  <input
                    class="flex-1 bg-neutral-700 rounded-xl px-3 py-2 text-white text-sm outline-none disabled:opacity-50"
                    value={javaPath()}
                    disabled={pathsLocked()}
                    spellcheck={false}
                    onInput={(e) => $settings.javaPath(ctx, e.currentTarget.value)}
                  />
                  <Button class="h-10 px-4" disabled={pathsLocked()} onClick={() => $settings.javaSet(ctx, javaPath())}>
                    {m.settings_save()}
                  </Button>
                </div>
                <p class="text-xs text-white/50">{m.settings_java_hint()}</p>
                <Show when={pathsLocked()}>
                  <p class="text-xs text-amber-400">{m.settings_paths_locked()}</p>
                </Show>
              </div>
            </div>
          </Category>
          <Category title={m.settings_category_disk()}>
            <DiskPanel />
          </Category>
          <Category title={m.settings_category_appearance()}>
            <div class="flex flex-col gap-2 w-full">
              <Label class="text-white text-xl font-medium">
                {m.settings_background()}
              </Label>
              <div class="flex items-center flex-wrap justify-start w-full gap-2">
                <Show when={backgrounds()}>
                  {(data) => (
                    <For each={data()}>
                      {(bg) => {
                        const isActive = useAtomAccessor($bgIsActive(bg.id))
                        return (
                          <SelectTargetButton variant={isActive() ? "active" : "default"} onClick={() => $settings.background.select(ctx, bg.id)}>
                            <img src={bg.url} alt={bg.title} loading="lazy" class="object-cover h-full w-full" />
                          </SelectTargetButton>
                        )
                      }}
                    </For>
                  )}
                </Show>
              </div>
            </div>
            <div class="flex flex-col gap-2 w-full">
              <Label class="text-white text-xl font-medium">
                {m.settings_locale()}
              </Label>
              <div class="flex gap-2">
                <For each={["ru", "en"] as const}>
                  {(locale) => (
                    <Button
                      class="h-9 px-4 uppercase"
                      variant={getLocale() === locale ? "success" : "default"}
                      onClick={() => {
                        setLocale(locale)
                        document.documentElement.lang = locale
                      }}
                    >
                      {locale}
                    </Button>
                  )}
                </For>
              </div>
            </div>
          </Category>
          <Category title={m.settings_category_extra()}>
            <div class="flex flex-col gap-2 w-full">
              <div class="grid grid-cols-2 auto-rows-auto w-full gap-2">
                <For each={SYSTEM_EVENTS}>
                  {({ event, label }) => (
                    <Button class="h-12 w-full text-lg" onClick={() => event(ctx)}>
                      {label}
                    </Button>
                  )}
                </For>
              </div>
            </div>
            <div class="flex flex-col gap-2 w-full">
              <div class="flex items-center justify-between w-full">
                <Label class="text-white text-xl font-medium">
                  {m.settings_debug()}
                </Label>
                <Button class="h-9 px-4" onClick={() => $settings.debug(ctx, !debug())}>
                  {debug() ? m.settings_disable() : m.settings_enable()}
                </Button>
              </div>
              <Show when={debug()}>
                <div class="flex flex-col gap-2 w-full text-[12px] text-white/70">
                  <p>{m.settings_debug_build()}: {version()} ({channel()})</p>
                  <p>{m.settings_debug_game_dir()}: {gameDir()}</p>
                  <p>{m.settings_java()}: {javaPath()}</p>
                  <p>{m.settings_debug_pid()}: {gamePid() ?? "—"}</p>
                  <p class="pt-2 text-white/50">{m.settings_debug_bundles()}</p>
                  <pre class="bg-black/50 p-2 max-h-32 overflow-auto whitespace-pre-wrap">{JSON.stringify(bundles(), null, 2)}</pre>
                  <p class="pt-2 text-white/50">{m.settings_debug_servers()}</p>
                  <pre class="bg-black/50 p-2 max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(servers(), null, 2)}</pre>
                  <div class="pt-2">
                    <PackChip />
                  </div>
                </div>
              </Show>
            </div>
            <div class="flex items-center gap-2 w-full">
              <Label class="text-white text-xl font-medium">
                {m.settings_version()}
              </Label>
              <div class="flex items-center justify-center bg-neutral-700 rounded-xl px-3 py-1">
                <p class="text-[14px]">
                  {version() || "—"}
                </p>
              </div>
              <div class="flex items-center justify-center bg-neutral-700 rounded-xl px-3 py-1">
                <p class="text-[14px] uppercase">
                  {channel() || "dev"}
                </p>
              </div>
            </div>
          </Category>
          </Show>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
