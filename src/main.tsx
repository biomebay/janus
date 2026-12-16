import 'virtual:uno.css'
import "./index.css"

import { render, Show } from 'solid-js/web';
import { createCtx, Ctx } from "@reatom/core"
import { reatomContext, useAtom } from '@reatom/npm-solid-js'
import { Router } from "@solidjs/router";
import { Wrapper } from './shared/components/app/components/layout';
import { Component, ParentComponent } from 'solid-js';
import { $appState, $globalState, $app } from './shared/components/app/models/app.model';
import { LoaderSpin } from './shared/ui/loader';
import { Toaster } from './shared/ui/sonner';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'solid-sonner';
import { probeApi, setApiBase } from './shared/lib/client';
import { m } from './paraglide/messages';
import { getLocale } from './paraglide/runtime';
import { initUpdater } from './shared/components/update/models/update.model';
import { hasStoredSession } from './shared/components/auth/models/auth.model';

const ReatomWrapper: ParentComponent<{ ctx: Ctx }> = (props) => 
  <reatomContext.Provider value={props.ctx}>{props.children}</reatomContext.Provider>

const RouterEntry = () => {
  const [isLoading] = useAtom($appState.isLoading);
  const [routes] = useAtom($appState.routes)

  return (
    <Show when={!isLoading()} fallback={<LoaderSpin />}>
      <Router>{routes()}</Router>
    </Show>
  )
}

const Entrypoint: Component<{ ctx: Ctx }> = (props) => (
  <ReatomWrapper ctx={props.ctx}>
    <Wrapper>
      <RouterEntry />
    </Wrapper>
    <Toaster position='top-right' visibleToasts={3} gap={8} />
  </ReatomWrapper>
)

async function start() {
  const ctx = createCtx()

  // `<html lang>` must follow the resolved locale, not the hardcoded `ru`.
  document.documentElement.lang = getLocale()

  // Rust keeps its own small catalog; it needs the locale the UI resolved.
  invoke("settings_locale_set", { locale: getLocale() }).catch(() => undefined)

  // Decide the entry route before the first render: the loader is shown until
  // the session check finishes, so nothing flashes behind it.
  if (!hasStoredSession()) {
    window.history.replaceState({}, "", "/auth")
  }

  if (import.meta.env.DEV) {
    await import("solid-devtools")
  }

  // A bundle built without VITE_API_URL would send every request to the
  // webview origin; the baked Rust value is the fallback.
  if (!import.meta.env.VITE_API_URL) {
    await invoke<string>('api_base')
      .then((base) => setApiBase(base))
      .catch(() => undefined);
  }

  $app.init(ctx);

  render(() => <Entrypoint ctx={ctx} />, document.getElementById('root')!)
  $globalState.isInited(ctx, true);

  // Fire-and-forget, after the toaster is mounted: a newer build shows a toast.
  void initUpdater(ctx);

  // Surface a wrong/unreachable API origin instead of silent empty lists.
  void probeApi().then((failure) => {
    if (failure) toast.error(m.api_unreachable({ error: failure }));
  });
}
start().catch((e) => console.error("Failed to start app:", e))