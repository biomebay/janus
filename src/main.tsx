import 'virtual:uno.css'
import "./index.css"

import { render, Show } from 'solid-js/web';
import { createCtx, Ctx } from "@reatom/core"
import { reatomContext, useAtom } from '@reatom/npm-solid-js'
import { Router } from "@solidjs/router";
import { Wrapper } from './shared/components/layout';
import { Component, ParentComponent } from 'solid-js';
import { $appState, $globalState, $app } from './shared/app.model';
import { LoaderSpin } from './shared/ui/loader';
import { Toaster } from './shared/ui/sonner';
import { invoke } from '@tauri-apps/api/core';
import { getLocale } from './paraglide/runtime';
import { initUpdater } from './shared/components/update.model';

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

  // Rust keeps its own small catalog; it needs the locale the UI resolved.
  invoke("settings_locale_set", { locale: getLocale() }).catch(() => undefined)

  // Decide the entry route before the first render: the loader is shown until
  // the session check finishes, so nothing flashes behind it.
  if (!localStorage.getItem("isAuthed")) {
    window.history.replaceState({}, "", "/auth")
  }

  if (import.meta.env.DEV) {
    await import("solid-devtools")
  }

  $app.init(ctx);

  render(() => <Entrypoint ctx={ctx} />, document.getElementById('root')!)
  $globalState.isInited(ctx, true);

  // Fire-and-forget, after the toaster is mounted: a newer build shows a toast.
  void initUpdater();
}
start().catch((e) => console.error("Failed to start app:", e))