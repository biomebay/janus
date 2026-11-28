import { Component, For, Show } from "solid-js";
import { tv } from "tailwind-variants";
import { useMatch, useNavigate } from "@solidjs/router";
import { AppRoute, ROUTES } from "../../router.tsx";
import { Transition } from "solid-transition-group"
import { $settings, SYSTEM_ACTIONS } from "./settings.model.ts";
import { Settings } from "./settings.tsx";
import { useAtomAccessor } from "../lib/utils.ts";
import { PlayerAvatar } from "../ui/avatar.tsx";

const buttonVariant = tv({
  base: `flex items-center cursor-pointer pointer-events-auto justify-center`,
  variants: {
    variant: { default: "text-white/40", active: "text-white" }
  },
  defaultVariants: { variant: "default" }
})

const InternalHeaderItem: Component<{ title: string, path: string }> = (props) => {
  const match = useMatch(() => props.path);
  const navigate = useNavigate();

  return (
    <button
      class={buttonVariant({ variant: Boolean(match()) ? "active" : "default" })}
      onClick={() => navigate(props.path, { scroll: false })}
    >
      <p class="uppercase leading-5 text-2xl font-semibold select-none">
        {props.title}
      </p>
    </button>
  )
}

const extractValidRoutes = (
  routes: AppRoute[],
  targets: string[]
): AppRoute[] => {
  return routes.reduce((acc, route) => {
    const validChildren = route.children ? extractValidRoutes(route.children, targets) : [];
    const isValidOrigin = route.metadata && targets.includes(route.metadata.origin);

    if (isValidOrigin) {
      acc.push({ ...route, children: validChildren });
    } else if (validChildren.length > 0) {
      acc.push(...validChildren);
    }

    return acc;
  }, [] as AppRoute[]);
};

const PagesList = () => {
  const isOpen = useAtomAccessor($settings.isOpen);
  const exacted = extractValidRoutes(ROUTES, ["main", "news"]);

  return (
    <div class="flex items-end justify-center h-full w-1/3 overflow-hidden relative">
      <Transition name="slide-up">
        <Show when={!isOpen()}>
          <div class="flex items-end justify-center h-full gap-6 w-full">
            <For each={exacted}>
              {({ metadata, path }) => <InternalHeaderItem title={metadata!.title} path={path} />}
            </For>
          </div>
        </Show>
      </Transition>
    </div>
  )
}

const SystemButton: Component<typeof SYSTEM_ACTIONS[number]> = (props) => {
  return (
    <button
      class="select-none text-white pointer-events-auto h-8
      py-1 px-4 text-[16px] font-semibold hover:bg-white/20 cursor-pointer"
      onClick={props.event}
    >
      {props.label}
    </button>
  )
}

const UserBadge = () => {
  const nickname = localStorage.getItem("nickname") ?? "";
  const avatar = localStorage.getItem("avatar") ?? "";

  if (!nickname) return null;

  return (
    <div class="flex min-w-0 items-center gap-2 bg-white/10
      rounded-xl pl-1.5 pr-4 py-1 pointer-events-none">
      <PlayerAvatar
        src={avatar}
        nickname={nickname}
        class="size-6 shrink-0 rounded-lg object-cover"
        fallbackClass="size-6 text-xs"
      />
      <p class="min-w-0 truncate text-white text-sm font-semibold select-none leading-5">
        {nickname}
      </p>
    </div>
  );
}

const SystemEnd = () => {
  return (
    <div class="flex shrink-0 bg-white/10 rounded-xl overflow-hidden
      items-center justify-between *:last:bg-red-700 *:last:hover:bg-red-800">
      <For each={SYSTEM_ACTIONS}>
        {(action) => <SystemButton label={action.label} event={action.event} />}
      </For>
    </div>
  )
}

export const AppHeader = (props: { minimal?: boolean }) => {
  const isSettingsOpen = useAtomAccessor($settings.isOpen);

  return (
    <header
      class={`relative flex items-end justify-between w-full px-4 min-h-14 z-70 ${
        isSettingsOpen() ? "bg-neutral-950 border-b border-white/10" : ""
      }`}
    >
      <div data-tauri-drag-region class="absolute inset-0 z-0" />
      <div class="relative z-10 flex w-full justify-between items-end h-full pointer-events-none">
        <div class="flex h-full z-10 min-w-0 select-none w-1/3 items-end gap-2">
          <img
            src="/favicon-96x96.png"
            width={40}
            height={40}
            alt=""
            class="min-w-10 w-10 max-h-10 min-h-10"
          />
          <p class="font-[PIXY] leading-6 text-white self-end text-3xl">
            Fasberry
          </p>
        </div>
        <Show when={!props.minimal}>
          <PagesList />
        </Show>
        <div class='flex min-w-0 items-end justify-end h-full z-80 w-1/3 gap-2'>
          <Show when={!props.minimal}>
            <UserBadge />
            <Settings />
          </Show>
          <SystemEnd />
        </div>
      </div>
    </header>
  )
}
