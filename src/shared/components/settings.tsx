import { useCtx } from "@reatom/npm-solid-js"
import { $appearance } from "./appearance.model"
import { appState } from "../app.model"
import { PackChip } from "./pack"
import { Drawer, DrawerContent, DrawerTrigger } from "../ui/drawer"
import { Label } from "../ui/label"
import { Slider, SliderFill, SliderLabel, SliderThumb, SliderTrack } from "../ui/slider"
import { Component, For, JSX, Show, splitProps } from "solid-js"
import { $settings, SYSTEM_EVENTS } from "./settings.model"
import { $content, $game, $serverStatus } from "./main.model"
import { Button } from "../ui/button"
import { tv, VariantProps } from "tailwind-variants"
import { cn } from "../lib/cn"
import { atom } from "@reatom/core"
import { useAtomAccessor } from "../lib/utils"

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

const bgIsActive = (id: number) => atom((ctx) => ctx.spy($appearance.bgImg).id === id)

export const Settings = () => {
  const ctx = useCtx()
  const backgrounds = useAtomAccessor($settings.background.fetch.dataAtom)
  const isOpen = useAtomAccessor($settings.isOpen);
  const version = useAtomAccessor(appState.version)
  const channel = useAtomAccessor(appState.channel)
  const ram = useAtomAccessor($settings.ram);
  const gameDir = useAtomAccessor($settings.gameDir);
  const debug = useAtomAccessor($settings.debug);
  const gamePid = useAtomAccessor($game.pid);
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom);
  const bundles = useAtomAccessor($content.bundles);

  return (
    <Drawer side="top" open={isOpen()} onOpenChange={v => $settings.isOpen(ctx, v)}>
      <DrawerTrigger class="z-60 relative pointer-events-auto">
        <div class='flex bg-white/10 h-8 rounded-xl hover:bg-white/20 px-3 py-1 cursor-pointer'>
          <p class="leading-6 select-none text-4 font-semibold text-white">
            {isOpen() ? "Назад" : "Настройки"}
          </p>
        </div>
      </DrawerTrigger>
      <DrawerContent withResizer={false} class="flex h-dvh w-full overflow-y-auto pt-24 pb-10">
        <div class="m-auto flex flex-col items-center gap-12 w-[60%]">
          <div class="flex flex-col gap-2 w-full">
            <Label class="text-white text-xl font-medium">
              Игра
            </Label>
            <div class="flex flex-col items-center w-full">
              <Slider
                class="flex flex-col px-2 items-center w-full"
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
                    RAM для игры
                  </SliderLabel>
                  <p>{ram()} MB</p>
                </div>
              </Slider>
            </div>
            <div class="flex flex-col gap-2 w-full pt-4">
              <div class="flex items-center w-full justify-between gap-2">
                <p class="text-white text-xl font-medium">Папка игры</p>
                <Button class="h-9 px-4" onClick={() => $settings.gameDirOpen(ctx)}>
                  Открыть
                </Button>
              </div>
              <div class="flex gap-2 w-full">
                <input
                  class="flex-1 bg-neutral-700 rounded-xl px-3 py-2 text-white text-sm outline-none"
                  value={gameDir()}
                  spellcheck={false}
                  onInput={(e) => $settings.gameDir(ctx, e.currentTarget.value)}
                />
                <Button class="h-10 px-4" onClick={() => $settings.gameDirSet(ctx, gameDir())}>
                  Сохранить
                </Button>
              </div>
            </div>
          </div>
          <div class="flex flex-col gap-2 w-full">
            <Label class="text-white text-xl font-medium">
              Фон лаунчера
            </Label>            <div class="flex items-center flex-wrap justify-start w-full gap-2">
              <Show when={backgrounds()}>
                {(data) => (
                  <For each={data()}>
                    {(bg) => {
                      const isActive = useAtomAccessor(bgIsActive(bg.id))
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
              Прочее
            </Label>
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
                Отладка
              </Label>
              <Button class="h-9 px-4" onClick={() => $settings.debug(ctx, !debug())}>
                {debug() ? "Выключить" : "Включить"}
              </Button>
            </div>
            <Show when={debug()}>
              <div class="flex flex-col gap-2 w-full text-[12px] text-white/70">
                <p>build: {version()} ({channel()})</p>
                <p>game dir: {gameDir()}</p>
                <p>game pid: {gamePid() ?? "—"}</p>
                <p class="pt-2 text-white/50">content bundles</p>
                <pre class="bg-black/50 p-2 max-h-32 overflow-auto whitespace-pre-wrap">{JSON.stringify(bundles(), null, 2)}</pre>
                <p class="pt-2 text-white/50">server status (raw)</p>
                <pre class="bg-black/50 p-2 max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(servers(), null, 2)}</pre>
                <div class="pt-2">
                  <PackChip />
                </div>
              </div>
            </Show>
          </div>
          <div class="flex items-center gap-2 w-full">
            <Label class="text-white text-xl font-medium">
              Версия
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
        </div>
      </DrawerContent>
    </Drawer>
  )
}