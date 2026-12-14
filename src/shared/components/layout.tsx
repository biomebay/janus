import { createSignal, onCleanup, onMount, Show, type ParentComponent } from 'solid-js';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-shell';
import { useCtx } from '@reatom/npm-solid-js';
import {
  applyProgress, $dwnld, $prefetch,
  type PrefetchProgressPayload, type ProgressPayload
} from './main.model';
import { AppHeader } from './header';
import { $appearance } from './appearance.model';
import { $appState } from './app.model';
import { Background } from '../ui/background';
import { useAtomAccessor } from '../lib/utils';
import { offline } from '../lib/client';
import { m } from '../../paraglide/messages';

const DevicePendingBanner = () => {
  const [pending] = createSignal(localStorage.getItem("deviceStatus") === "pending")

  return (
    <Show when={pending()}>
      <div class="relative z-2 mx-4 mt-3 flex items-center justify-between gap-3
        rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100">
        <span>{m.auth_device_pending_hint()}</span>
        <button
          type="button"
          class="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 font-medium duration-150 hover:bg-white/20"
          onClick={() => open(`${import.meta.env.VITE_APP_URL}/menu`)}
        >
          {m.auth_device_pending_open()}
        </button>
      </div>
    </Show>
  )
}

export const MainLayout: ParentComponent = (props) => {
  const bgImg = useAtomAccessor($appearance.bgImg);

  return (
    <>
      <Background imgUrl={bgImg().url} />
      <AppHeader />
      <DevicePendingBanner />
      <main class="flex flex-col flex-1 gap-12 py-6
        items-center w-full min-h-0 relative px-4 z-2 overflow-hidden">
        {props.children}
      </main>
    </>
  );
}

const RootBackground = () => {
  const isLoading = useAtomAccessor($appState.isLoading)

  return (
    <Show when={isLoading()}>
      <Background />
    </Show>
  )
}

export const Wrapper: ParentComponent = (props) => {
  const ctx = useCtx();

  // The download keeps running when the player opens news or settings, so the
  // listener lives in the always-mounted wrapper, not in the main screen.
  onMount(() => {
    // A webview reload loses the launch IPC listener; ask Rust whether the
    // previous launch is still running and keep the Play button locked.
    $dwnld.watch(ctx);

    let unlisten: (() => void) | undefined;

    let unlistenPrefetch: (() => void) | undefined;

    listen<ProgressPayload>('download-progress', (event) => applyProgress(ctx, event.payload))
      .then((off) => {
        unlisten = off;
      })
      .catch(() => {});

    listen<PrefetchProgressPayload>('prefetch-progress', (event) => $prefetch.progress(ctx, event.payload))
      .then((off) => {
        unlistenPrefetch = off;
      })
      .catch(() => {});

    onCleanup(() => {
      unlisten?.();
      unlistenPrefetch?.();
    });
  });

  return (
    <div
      data-tauri-drag-region
      class="flex flex-col w-vw h-dvh relative overflow-hidden"
    >
      <RootBackground />
      <Show when={offline()}>
        <div class="fixed top-0 left-0 right-0 z-100 bg-amber-600 text-black text-sm py-1 px-3 text-center">
          {m.common_offline()}
          <button class="underline ml-1" onClick={() => window.location.reload()}>{m.common_retry()}</button>
        </div>
      </Show>
      {props.children}
    </div>
  )
}
