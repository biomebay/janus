import { Component, For, Show } from "solid-js";
import { tv } from "tailwind-variants";
import { useMatch, useNavigate } from "@solidjs/router";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AppRoute, ROUTES } from "../../../../router.tsx";
import { Transition } from "solid-transition-group"
import { $settings } from "../../settings/models/settings.model.ts";
import { Settings } from "../../settings/components/settings.tsx";
import { useAtomAccessor } from "../../../lib/utils.ts";
import { PlayerAvatar } from "../../../ui/avatar.tsx";
import { session } from "../../auth/models/auth.model";
import { m } from "../../../../paraglide/messages";

const win = getCurrentWindow();

const SYSTEM_ACTIONS = [
  { label: "—", ariaLabel: m.header_minimize(), event: () => win.minimize() },
  { label: "✕", ariaLabel: m.header_close(), event: () => win.close() },
];

const buttonVariant = tv({
  base: `relative flex items-center cursor-pointer pointer-events-auto justify-center transition-colors
    rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-400`,
  variants: {
    variant: { default: "text-white/40 hover:text-white/75", active: "text-white" }
  },
  defaultVariants: { variant: "default" }
})

const InternalHeaderItem: Component<{ title: string, path: string }> = (props) => {
  const match = useMatch(() => props.path);
  const navigate = useNavigate();

  const active = () => Boolean(match())

  return (
    <button
      type="button"
      aria-current={active() ? "page" : undefined}
      class={buttonVariant({ variant: active() ? "active" : "default" })}
      onClick={() => navigate(props.path, { scroll: false })}
    >
      <p class="uppercase leading-5 text-2xl font-semibold select-none">
        {props.title}
      </p>
      <span
        class="absolute -bottom-0.5 left-1/2 h-0.5 w-10 -translate-x-1/2 rounded-full
          bg-white transition-opacity duration-150"
        classList={{ 'opacity-100': active(), 'opacity-0': !active() }}
      />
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
              {({ metadata, path }) => (
                <InternalHeaderItem title={metadata?.title ?? ""} path={path} />
              )}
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
      type="button"
      aria-label={props.ariaLabel}
      title={props.ariaLabel}
      class="select-none text-white pointer-events-auto h-8
      py-1 px-4 text-[16px] font-semibold hover:bg-white/20 cursor-pointer
      focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-green-400"
      onClick={props.event}
    >
      {props.label}
    </button>
  )
}

const UserBadge = () => {
  const auth = () => session();

  return (
    <Show when={auth().nickname}>
      {(nickname) => (
        <div class="flex min-w-0 items-center gap-2 bg-white/10
          rounded-xl pl-1.5 pr-4 py-1 pointer-events-none">
          <PlayerAvatar
            src={auth().avatar}
            nickname={nickname()}
            class="size-6 shrink-0 rounded-lg object-cover"
            fallbackClass="size-6 text-xs"
          />
          <p class="min-w-0 truncate text-white text-sm font-semibold select-none leading-5">
            {nickname()}
          </p>
        </div>
      )}
    </Show>
  );
}

const SystemEnd = () => {
  return (
    <div class="flex shrink-0 bg-white/10 rounded-xl overflow-hidden
      items-center justify-between *:last:bg-red-700 *:last:hover:bg-red-800">
      <For each={SYSTEM_ACTIONS}>
        {(action) => (
          <SystemButton
            label={action.label}
            ariaLabel={action.ariaLabel}
            event={action.event}
          />
        )}
      </For>
    </div>
  )
}

export const AppHeader = (props: { minimal?: boolean }) => {
  const isSettingsOpen = useAtomAccessor($settings.isOpen);

  return (
    <header
      class={`relative flex items-end justify-between w-full px-4 min-h-14 z-70 ${
        isSettingsOpen() ? "bg-neutral-950" : ""
      }`}
    >
      <Show when={isSettingsOpen()}>
        <div class="pointer-events-none absolute inset-x-0 top-full mt-2 h-px bg-neutral-800/70" />
      </Show>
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
            Biomebay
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
