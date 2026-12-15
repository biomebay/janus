import { onCleanup, onMount, Show, type ParentComponent } from 'solid-js';
import { open } from '@tauri-apps/plugin-shell';
import { useCtx } from '@reatom/npm-solid-js';
import {
  applyProgress, $dwnld, $prefetch, $serverStatus,
  type PrefetchProgressPayload, type ProgressPayload
} from '../../main/models/main.model';
import { AppHeader } from './header';
import { $appearance, backgroundSrc } from '../../appearance/models/appearance.model';
import { $authReady, $appState } from '../models/app.model';
import { $auth, deviceStatus, redirectToAuth, session } from '../../auth/models/auth.model';
import { Background } from '../../../ui/background';
import { useAtomAccessor } from '../../../lib/utils';
import { offline } from '../../../lib/client';
import { listenEvent } from '../../../lib/events';
import { TraySync } from './tray-sync';
import { m } from '../../../../paraglide/messages';

const DevicePendingBanner = () => {
  const pending = () => deviceStatus() === "pending"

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
      <Background imgUrl={backgroundSrc(bgImg())} />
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

    const stopProgress = listenEvent<ProgressPayload>(
      'download-progress',
      (payload) => applyProgress(ctx, payload),
    );
    const stopPrefetch = listenEvent<PrefetchProgressPayload>(
      'prefetch-progress',
      (payload) => $prefetch.progress(ctx, payload),
    );

    // Returning from the web panel (device approval, session changes) must
    // refresh the session and server state without waiting for a restart.
    let lastRevalidate = 0;
    let revalidating = false;

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!ctx.get($authReady) || !session().authenticated) return;

      const now = Date.now();
      if (revalidating || now - lastRevalidate < 1500) return;

      lastRevalidate = now;
      revalidating = true;

      $serverStatus.fetch(ctx);

      $auth.basic.restore(ctx)
        .then((restored) => {
          if (restored) return;

          redirectToAuth();
        })
        .catch(() => undefined)
        .finally(() => {
          revalidating = false;
        });
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    onCleanup(() => {
      stopProgress();
      stopPrefetch();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    });
  });

  return (
    <div
      data-tauri-drag-region
      class="flex flex-col w-vw h-dvh relative overflow-hidden"
    >
      <RootBackground />
      <TraySync />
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
