import { useCtx } from "@reatom/npm-solid-js"
import { $appearance } from "./appearance.model"
import { $appState } from "./app.model"
import { PackChip } from "./pack"
import { Drawer, DrawerContent, DrawerTrigger } from "../ui/drawer"
import { Label } from "../ui/label"
import { Separator } from "../ui/separator"
import {
  Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack
} from "../ui/slider"
import {
  Component, createSignal,
  For, JSX, onCleanup, onMount, Show, splitProps
} from "solid-js"
import { $settings } from "./settings.model"
import {
  $content, $disk, $dwnld, $game, $prefetch, $serverStatus
} from "./main.model"
import { m } from "../../paraglide/messages"
import { getLocale, setLocale } from "../../paraglide/runtime"
import { Button } from "../ui/button"
import { tv, VariantProps } from "tailwind-variants"
import { cn } from "../lib/cn"
import { atom } from "@reatom/core"
import { useAtomAccessor } from "../lib/utils"
import { formatBytes } from "../lib/format"
import { LocaleFlag } from "../ui/locale-flag"
import { PlayerAvatar } from "../ui/avatar"

type SelectTargetButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof selectTargetButtonVariants> & {
    children?: JSX.Element;
  };

const selectTargetButtonVariants = tv({
  base: `flex border-2 items-center bg-neutral-600 w-16 h-16
    overflow-hidden rounded-xl`,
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
      <Label class="text-white/60 text-sm font-semibold
        uppercase tracking-wide whitespace-nowrap">
        {props.title}
      </Label>
      <Separator />
    </div>
    <div class="flex flex-col gap-6 w-full">
      {props.children}
    </div>
  </section>
)

const LOCALES = [
  { id: "ru", label: "Русский" },
  { id: "en", label: "English" },
] as const

/** A scrollable list instead of one button per language. */
const LocaleSelect = () => {
  const [open, setOpen] = createSignal(false)
  const current = () => LOCALES.find((locale) => locale.id === getLocale()) ?? LOCALES[0]

  return (
    <div class="relative w-full max-w-64">
      <Show when={open()}>
        <div class="fixed inset-0 z-10" onClick={() => setOpen(false)} />
      </Show>
      <button
        type="button"
        class="relative z-20 flex h-11 w-full items-center gap-3
        rounded-xl bg-neutral-800 px-3 text-white hover:bg-neutral-700"
        onClick={() => setOpen(!open())}
      >
        <LocaleFlag locale={current().id} class="h-4 w-6" />
        <span class="flex-1 text-left text-sm font-medium">{current().label}</span>
        <span class={`text-white/50 transition-transform ${open() ? "rotate-180" : ""}`}>
          ⌄
        </span>
      </button>
      <Show when={open()}>
        <div class="absolute inset-x-0 top-full z-20 mt-2 max-h-56
          overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-1 shadow-xl">
          <For each={LOCALES}>
            {(locale) => (
              <button
                type="button"
                class="flex w-full items-center gap-3 rounded-lg
                px-3 py-2 text-sm text-white hover:bg-white/10"
                onClick={() => {
                  setLocale(locale.id)
                  document.documentElement.lang = locale.id
                  setOpen(false)
                }}
              >
                <LocaleFlag locale={locale.id} class="h-4 w-6" />
                <span class="flex-1 text-left">{locale.label}</span>
                <Show when={getLocale() === locale.id}>
                  <span class="text-green-400">✓</span>
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

const Account = () => {
  const nickname = localStorage.getItem("nickname") ?? ""
  const avatar = localStorage.getItem("avatar") ?? ""

  return (
    <div class="flex items-center gap-3 w-full">
      <PlayerAvatar
        src={avatar}
        nickname={nickname || "?"}
        class="size-12 rounded-xl object-cover"
        fallbackClass="size-12 rounded-xl text-lg"
      />
      <div class="flex flex-col">
        <p class="text-white text-xl font-medium leading-6">{nickname || "—"}</p>
      </div>
    </div>
  )
}

const DISK_COLORS = ["#f97316", "#22c55e", "#3b82f6", "#a855f7", "#eab308", "#ef4444"]

const DiskPanel = () => {
  const ctx = useCtx()
  const usage = useAtomAccessor($disk.usage.dataAtom)
  const usageStatus = useAtomAccessor($disk.usage.statusesAtom)
  const cleanupStatus = useAtomAccessor($disk.cleanup.statusesAtom)

  onMount(() => $disk.usage(ctx))

  const loading = () => usageStatus()?.isPending ?? false
  const cleaning = () => cleanupStatus()?.isPending ?? false

  const parts = () => {
    const data = usage()
    if (!data) return []

    return [
      { label: m.settings_disk_runtimes(), value: data.runtimes, color: DISK_COLORS[0] },
      { label: m.settings_assets(), value: data.assets, color: DISK_COLORS[1] },
      { label: m.settings_libraries(), value: data.libraries, color: DISK_COLORS[2] },
      { label: m.settings_disk_mods(), value: data.mods, color: DISK_COLORS[3] },
      { label: m.settings_java(), value: data.java, color: DISK_COLORS[4] },
      { label: m.settings_disk_packs(), value: data.packs, color: DISK_COLORS[5] },
    ]
  }

  const total = () => parts().reduce((sum, part) => sum + part.value, 0)
  const radius = 42
  const circumference = 2 * Math.PI * radius

  // One arc per non-empty category; zero-size slices would draw a dot.
  const segments = () => {
    const sum = total() || 1
    let offset = 0

    return parts()
      .filter((part) => part.value > 0)
      .map((part) => {
        const length = (part.value / sum) * circumference
        const segment = { ...part, length, offset }
        offset += length
        return segment
      })
  }

  return (
    <div class="flex flex-col gap-3 w-full">
      <Show
        when={usage()}
        fallback={<p class="text-sm text-white/50">{loading() ? "…" : "—"}</p>}
      >
        {(data) => (
          <div class="flex flex-col items-center gap-4 w-full rounded-xl bg-neutral-800/50 p-4">
            <div class="relative size-52">
              <svg viewBox="0 0 100 100" class="size-full -rotate-90">
                <circle cx="50" cy="50" r={radius} fill="none" stroke="#262626" stroke-width="12" />
                <For each={segments()}>
                  {(segment) => (
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke={segment.color}
                      stroke-width="12"
                      stroke-dasharray={`${segment.length} ${circumference - segment.length}`}
                      stroke-dashoffset={-segment.offset}
                    />
                  )}
                </For>
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center">
                <span class="text-xs uppercase text-white/50">
                  {m.settings_category_total()}
                </span>
                <span class="text-lg font-semibold text-white">
                  {formatBytes(data().total)}
                </span>
              </div>
            </div>
            <div class="grid grid-cols-1 gap-x-6 gap-y-1 w-full text-xs sm:grid-cols-2">
              <For each={segments()}>
                {(segment) => (
                  <div class="flex min-w-0 items-center gap-2">
                    <span class="size-2 shrink-0 rounded-full" style={{ background: segment.color }} />
                    <span class="min-w-0 truncate text-white/60">{segment.label}</span>
                    <span class="ml-auto text-white">{formatBytes(segment.value)}</span>
                  </div>
                )}
              </For>
            </div>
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
  const launching = useAtomAccessor($dwnld.isActive)
  const prefetchStates = useAtomAccessor($prefetch.states)

  // Debug stays hidden: five taps on the version within a couple of seconds
  // toggle it, so support can turn it on without another control in the list.
  const [taps, setTaps] = createSignal(0)
  let tapTimer: ReturnType<typeof setTimeout> | undefined

  const tapVersion = () => {
    if (tapTimer) clearTimeout(tapTimer)
    tapTimer = setTimeout(() => setTaps(0), 2500)

    const next = taps() + 1
    if (next >= 5) {
      setTaps(0)
      $settings.debug(ctx, !debug())
      return
    }

    setTaps(next)
  }

  onCleanup(() => {
    if (tapTimer) clearTimeout(tapTimer)
  })

  // The game directory and JVM cannot change while files are being installed
  // or a launch is being prepared.
  const pathsLocked = () =>
    launching() || Object.values(prefetchStates()).some((state) => state.running)

  return (
    <Drawer side="top" open={isOpen()} onOpenChange={v => $settings.isOpen(ctx, v)}>
      <DrawerTrigger class="z-80 relative pointer-events-auto">
        <div class='flex bg-white/10 h-8 rounded-xl hover:bg-white/20 px-4 py-1 cursor-pointer'>
          <p class="leading-6 select-none text-base font-semibold text-white">
            {isOpen() ? m.nav_back() : m.nav_settings()}
          </p>
        </div>
      </DrawerTrigger>
      <DrawerContent withResizer={false} class="flex h-dvh w-full overflow-y-auto pt-24 pb-10">
        <div class="m-auto flex flex-col items-center gap-8 w-[60%]">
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
                  <Button
                    class="h-9 px-4"
                    disabled={pathsLocked()}
                    onClick={() => $settings.gameDirOpen(ctx)}
                  >
                    {m.settings_open()}
                  </Button>
                </div>
                <div class="flex gap-2 w-full">
                  <input
                    class="flex-1 bg-neutral-700 rounded-xl px-3
                    py-2 text-white text-sm outline-none disabled:opacity-50"
                    value={gameDir()}
                    disabled={pathsLocked()}
                    spellcheck={false}
                    onInput={(e) => $settings.gameDir(ctx, e.currentTarget.value)}
                  />
                  <Button
                    class="h-10 px-4"
                    disabled={pathsLocked()}
                    onClick={() => $settings.gameDirSet(ctx, gameDir())}
                  >
                    {m.settings_save()}
                  </Button>
                </div>
              </div>
              <div class="flex flex-col gap-2 w-full pt-4">
                <p class="text-white text-xl font-medium">{m.settings_java()}</p>
                <div class="flex gap-2 w-full">
                  <input
                    class="flex-1 bg-neutral-700 rounded-xl
                    px-3 py-2 text-white text-sm outline-none disabled:opacity-50"
                    value={javaPath()}
                    disabled={pathsLocked()}
                    spellcheck={false}
                    onInput={(e) => $settings.javaPath(ctx, e.currentTarget.value)}
                  />
                  <Button
                    class="h-10 px-4"
                    disabled={pathsLocked()}
                    onClick={() => $settings.javaSet(ctx, javaPath())}
                  >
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
                          <SelectTargetButton
                            variant={isActive() ? "active" : "default"}
                            onClick={() => $settings.background.select(ctx, bg.id)}
                          >
                            <img
                              src={bg.url}
                              alt={bg.title ?? ""}
                              loading="lazy"
                              class="object-cover h-full w-full"
                            />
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
              <LocaleSelect />
            </div>
          </Category>
          <Category title={m.settings_category_extra()}>
            <div
              class="flex items-center gap-2 w-full cursor-pointer select-none"
              onClick={tapVersion}
            >
              <p class="text-white text-xl font-medium">{m.settings_version()}</p>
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
            <Show when={debug()}>
              <div class="flex flex-col gap-2 w-full text-[12px] text-white/70">
                <p>{m.settings_debug_build()}: {version()} ({channel()})</p>
                <p>{m.settings_debug_game_dir()}: {gameDir()}</p>
                <p>{m.settings_java()}: {javaPath()}</p>
                <p>{m.settings_debug_pid()}: {gamePid() ?? "—"}</p>
                <p class="pt-2 text-white/50">{m.settings_debug_bundles()}</p>
                <pre class="bg-black/50 p-2 max-h-32 overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(bundles(), null, 2)}
                </pre>
                <p class="pt-2 text-white/50">{m.settings_debug_servers()}</p>
                <pre class="bg-black/50 p-2 max-h-56 overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(servers(), null, 2)}
                </pre>
                <div class="pt-2">
                  <PackChip />
                </div>
              </div>
            </Show>
          </Category>
          <Button
            variant="destructive"
            class="h-12 w-full text-lg"
            onClick={() => $settings.logout(ctx)}
          >
            {m.settings_logout()}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
