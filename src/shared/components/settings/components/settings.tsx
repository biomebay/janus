import { useCtx } from "@reatom/npm-solid-js"
import { $appearance } from "../../appearance/models/appearance.model"
import { $appState } from "../../app/models/app.model"
import { PackChip } from "../../pack/components/pack"
import { Drawer, DrawerContent, DrawerTrigger } from "../../../ui/drawer"
import {
  Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack
} from "../../../ui/slider"
import {
  Component, createEffect, createSignal,
  For, JSX, onCleanup, onMount, Show, splitProps
} from "solid-js"
import { $settings } from "../models/settings.model"
import { $service } from "../models/service.model"
import { ServerProfilePanel } from "./profile"
import { DevicesPanel } from "./devices"
import {
  $content, $disk, $dwnld, $game, $playTarget, $prefetch, $serverStatus
} from "../../main/models/main.model"
import { m } from "../../../../paraglide/messages"
import { getLocale, locales, setLocale, type Locale } from "../../../../paraglide/runtime"
import { Button } from "../../../ui/button"
import { tv, VariantProps } from "tailwind-variants"
import { cn } from "../../../lib/cn"
import { useAtomAccessor } from "../../../lib/utils"
import { formatBytes } from "../../../lib/format"
import { LocaleFlag } from "../../../ui/locale-flag"
import { PlayerAvatar } from "../../../ui/avatar"
import { Icon } from "../../../ui/icon"
import { session } from "../../auth/models/auth.model"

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
      type="button"
      {...others}
      class={cn(selectTargetButtonVariants({ variant: local.variant }), local.class)}
    >
      {local.children}
    </button>
  )
}

const Category: Component<{ title: string, children: JSX.Element }> = (props) => (
  <section class="flex flex-col gap-4 w-full">
    <div class="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-4 w-full">
      <h2 class="text-white/60 text-sm font-semibold
        uppercase tracking-wide whitespace-nowrap">
        {props.title}
      </h2>
    </div>
    <div class="flex flex-col gap-6 w-full">
      {props.children}
    </div>
  </section>
)

const LOCALE_LABELS: Record<Locale, string> = {
  ru: "Русский",
  en: "English",
}

const LOCALES = locales.map((id) => ({ id, label: LOCALE_LABELS[id] }))

const LocaleSelect = () => {
  const [open, setOpen] = createSignal(false)
  let rootRef: HTMLDivElement | undefined
  let triggerRef: HTMLButtonElement | undefined
  const current = () => LOCALES.find((locale) => locale.id === getLocale()) ?? LOCALES[0]!

  const options = () =>
    Array.from(rootRef?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])

  const focusOption = (index: number) => {
    const list = options()
    if (!list.length) return
    list[(index + list.length) % list.length]?.focus()
  }

  const close = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef?.focus()
  }

  createEffect(() => {
    if (!open()) return

    const isInside = (target: EventTarget | null) =>
      target instanceof Node && Boolean(rootRef?.contains(target))

    const onPointerDown = (event: PointerEvent) => {
      if (!isInside(event.target)) setOpen(false)
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!isInside(event.target)) setOpen(false)
    }
    const onWindowBlur = () => setOpen(false)

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("focusin", onFocusIn)
    window.addEventListener("blur", onWindowBlur)

    onCleanup(() => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("focusin", onFocusIn)
      window.removeEventListener("blur", onWindowBlur)
    })
  })

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (event) => {
    if (!open()) return

    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      close(true)
      return
    }

    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return

    event.preventDefault()
    const list = options()
    if (!list.length) return

    const focused = list.findIndex((item) => item === document.activeElement)
    if (event.key === "ArrowDown") focusOption(focused < 0 ? 0 : focused + 1)
    else if (event.key === "ArrowUp") focusOption(focused < 0 ? list.length - 1 : focused - 1)
    else if (event.key === "Home") focusOption(0)
    else focusOption(list.length - 1)
  }

  const onTriggerKeyDown: JSX.EventHandler<HTMLButtonElement, KeyboardEvent> = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return

    event.preventDefault()
    if (!open()) setOpen(true)

    requestAnimationFrame(() => {
      const list = options()
      if (!list.length) return
      const checked = list.findIndex((item) => item.getAttribute("aria-checked") === "true")
      const index = checked >= 0 ? checked : event.key === "ArrowUp" ? list.length - 1 : 0
      list[index]?.focus()
    })
  }

  return (
    <div
      ref={rootRef}
      class="relative w-full max-w-64"
      onKeyDown={onKeyDown}
      onFocusOut={(event) => {
        const next = event.relatedTarget
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setOpen(false)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open()}
        aria-controls={open() ? "locale-menu" : undefined}
        class="relative z-20 flex h-11 w-full items-center gap-3
        rounded-xl bg-neutral-800 px-3 text-white duration-150 hover:bg-neutral-700
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
        onClick={() => setOpen(!open())}
        onKeyDown={onTriggerKeyDown}
      >
        <LocaleFlag locale={current().id} class="size-6" />
        <span class="flex-1 text-left text-sm font-medium">{current().label}</span>
        <Icon
          name="sprite:chevron-down"
          class={`size-4 text-white/50 transition-transform ${open() ? "rotate-180" : ""}`}
        />
      </button>
      <Show when={open()}>
        <div
          id="locale-menu"
          role="menu"
          aria-label={m.settings_locale()}
          class="absolute inset-x-0 top-full z-20 mt-2 max-h-56
          overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-1 shadow-xl"
        >
          <For each={LOCALES}>
            {(locale) => (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={getLocale() === locale.id}
                class="flex w-full items-center gap-3 rounded-lg
                px-3 py-2 text-sm text-white duration-150 hover:bg-white/10
                focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-green-400"
                onClick={() => {
                  close()
                  setLocale(locale.id)
                }}
              >
                <LocaleFlag locale={locale.id} class="size-5" />
                <span class="flex-1 text-left">{locale.label}</span>
                <span classList={{
                  "flex size-5 shrink-0 items-center justify-center rounded-full": true,
                  "bg-green-500/15 text-green-400": getLocale() === locale.id,
                  "text-transparent": getLocale() !== locale.id,
                }}>
                  <Icon name="sprite:check" class="size-3.5" />
                </span>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

const Account = () => {
  const auth = () => session()

  return (
    <div class="flex items-center gap-3 w-full">
      <PlayerAvatar
        src={auth().avatar}
        nickname={auth().nickname || "?"}
        class="size-12 rounded-xl object-cover"
        fallbackClass="size-12 rounded-xl text-lg"
      />
      <div class="flex flex-col">
        <p class="text-white text-xl font-medium leading-6">{auth().nickname || "—"}</p>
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
            <div class="grid w-full grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-6 gap-y-1 text-xs">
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
  const bgImg = useAtomAccessor($appearance.bgImg)
  const isOpen = useAtomAccessor($settings.isOpen);
  const version = useAtomAccessor($appState.version)
  const channel = useAtomAccessor($appState.channel)
  const ram = useAtomAccessor($settings.ram);
  const systemMemory = useAtomAccessor($settings.systemMemory);
  const gameDir = useAtomAccessor($settings.gameDir);
  const debug = useAtomAccessor($settings.debug);
  const gamePid = useAtomAccessor($game.pid);
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom);
  const bundles = useAtomAccessor($content.bundles);
  const launching = useAtomAccessor($dwnld.isActive)
  const prefetchStates = useAtomAccessor($prefetch.states)
  const playTarget = useAtomAccessor($playTarget)
  const repairStatus = useAtomAccessor($service.repair.statusesAtom)
  const rollbackStatus = useAtomAccessor($service.rollback.statusesAtom)
  const diagnosticsStatus = useAtomAccessor($service.diagnostics.statusesAtom)
  const repairPending = () => repairStatus()?.isPending ?? false
  const rollbackPending = () => rollbackStatus()?.isPending ?? false
  const diagnosticsPending = () => diagnosticsStatus()?.isPending ?? false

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

  // Paths cannot change while files are installed or a launch is prepared.
  const pathsLocked = () =>
    launching() || Object.values(prefetchStates()).some((state) => state.running)

  // Keep a quarter of the machine and at least 2 GB for the OS and the rest of
  // the desktop; the backend also clamps the JVM heap at launch time.
  const maxRam = () => {
    const total = systemMemory()
    if (!total) return 16 * 1024

    const cap = Math.min(Math.floor(total * 0.75), total - 2048)
    return Math.max(1024, Math.floor(cap / 256) * 256)
  }

  createEffect(() => {
    const limit = maxRam()
    if (ram() > limit) $settings.ram(ctx, limit)
  })

  return (
    <Drawer side="top" open={isOpen()} onOpenChange={v => $settings.isOpen(ctx, v)}>
      <DrawerTrigger class="z-80 relative pointer-events-auto rounded-xl
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400">
        <div class='flex bg-white/10 h-8 rounded-xl hover:bg-white/20 px-4 py-1 cursor-pointer'>
          <p class="leading-6 select-none text-base font-semibold text-white">
            {isOpen() ? m.nav_back() : m.nav_settings()}
          </p>
        </div>
      </DrawerTrigger>
      <DrawerContent
        withResizer={false}
        aria-label={m.nav_settings()}
        class="flex h-dvh w-full overflow-y-auto pt-24 pb-10"
      >
        <div class="m-auto flex flex-col items-center gap-8 w-4/5 min-w-0">
          <Category title={m.settings_category_account()}>
            <Account />
          </Category>
          <Category title={m.settings_category_game()}>
            <div class="flex flex-col gap-2 w-full">
              <div class="flex flex-col items-center w-full">
                <Slider
                  class="flex flex-col gap-3 px-2 items-center w-full"
                  minValue={1 * 1024}
                  maxValue={maxRam()}
                  value={[ram()]}
                  step={1024 / 4}
                  onChange={v => $settings.ram(ctx, Math.min(v[0], maxRam()))}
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
                <p class="w-full px-2 text-xs text-white/50">
                  {m.settings_ram_hint({ max: m.unit_mb({ value: maxRam() }) })}
                </p>
              </div>
              <div class="flex flex-col gap-2 w-full pt-4">
                <label for="settings-game-dir" class="text-white text-xl font-medium">
                  {m.settings_game_dir()}
                </label>
                <div class="flex gap-2 w-full">
                  <input
                    id="settings-game-dir"
                    class="flex-1 bg-neutral-700 rounded-xl px-3
                    py-2 text-white text-sm outline-none disabled:opacity-50
                    focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
                    value={gameDir()}
                    disabled={pathsLocked()}
                    spellcheck={false}
                    onInput={(e) => $settings.gameDir(ctx, e.currentTarget.value)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    class="shrink-0"
                    disabled={pathsLocked()}
                    title={m.settings_open()}
                    aria-label={m.settings_open()}
                    onClick={() => $settings.gameDirOpen(ctx)}
                  >
                    <Icon name="sprite:folder" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    class="shrink-0"
                    disabled={pathsLocked()}
                    title={m.settings_save()}
                    aria-label={m.settings_save()}
                    onClick={() => $settings.gameDirSet(ctx, gameDir())}
                  >
                    <Icon name="sprite:device-floppy" />
                  </Button>
                </div>
              </div>
              <Show when={pathsLocked()}>
                <p class="text-xs text-amber-400">{m.settings_paths_locked()}</p>
              </Show>
            </div>
          </Category>
          <Category title={m.settings_category_devices()}>
            <DevicesPanel />
          </Category>
          <Category title={m.settings_category_profile()}>
            <ServerProfilePanel />
          </Category>
          <Category title={m.settings_category_disk()}>
            <DiskPanel />
          </Category>
          <Category title={m.settings_category_service()}>
            <div class="flex flex-col gap-3 w-full">
              <p class="text-xs text-white/50">{m.settings_service_hint()}</p>
              <div class="flex flex-wrap gap-2">
                <Button
                  class="h-10 px-4"
                  disabled={pathsLocked() || Boolean(gamePid()) || repairPending()}
                  onClick={() => $service.repair(ctx, playTarget())}
                >
                  {m.settings_repair()}
                </Button>
                <Button
                  class="h-10 px-4"
                  disabled={pathsLocked() || Boolean(gamePid()) || rollbackPending()}
                  onClick={() => $service.rollback(ctx, playTarget())}
                >
                  {m.settings_rollback()}
                </Button>
                <Button
                  class="h-10 px-4"
                  disabled={diagnosticsPending()}
                  onClick={() => $service.diagnostics(ctx, playTarget())}
                >
                  {m.settings_diagnostics()}
                </Button>
              </div>
            </div>
          </Category>
          <Category title={m.settings_category_appearance()}>
            <div class="flex flex-col gap-2 w-full">
              <h3 class="text-white text-xl font-medium">
                {m.settings_background()}
              </h3>
              <div class="flex items-center flex-wrap justify-start w-full gap-2">
                <Show when={backgrounds()}>
                  {(data) => (
                    <For each={data()}>
                      {(bg) => {
                        const isActive = () => bgImg().id === bg.id
                        const label = bg.title ?? `${m.settings_background()} ${bg.id}`
                        return (
                          <SelectTargetButton
                            variant={isActive() ? "active" : "default"}
                            aria-pressed={isActive()}
                            aria-label={label}
                            title={label}
                            class="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
                            onClick={() => $settings.background.select(ctx, bg.id)}
                          >
                            <img
                              src={bg.url}
                              alt=""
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
              <h3 class="text-white text-xl font-medium">
                {m.settings_locale()}
              </h3>
              <LocaleSelect />
            </div>
          </Category>
          <Category title={m.settings_category_extra()}>
            <button
              type="button"
              class="flex items-center gap-2 w-full cursor-pointer select-none rounded-xl text-left
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
              onClick={tapVersion}
            >
              <span class="text-white text-xl font-medium">{m.settings_version()}</span>
              <span class="flex items-center justify-center bg-neutral-700 rounded-xl px-3 py-1">
                <span class="text-[14px]">
                  {version() || "—"}
                </span>
              </span>
              <span class="flex items-center justify-center bg-neutral-700 rounded-xl px-3 py-1">
                <span class="text-[14px] uppercase">
                  {channel() || "dev"}
                </span>
              </span>
            </button>
            <Show when={debug()}>
              <div class="flex flex-col gap-2 w-full text-[12px] text-white/70">
                <p>{m.settings_debug_build()}: {version()} ({channel()})</p>
                <p>{m.settings_debug_game_dir()}: {gameDir()}</p>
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
            type="button"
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
