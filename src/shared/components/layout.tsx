import { Show, type ParentComponent } from 'solid-js';
import { AppHeader } from './header';
import { $appearance } from './appearance.model';
import { appState } from '../app.model';
import { Background } from '../ui/background';
import { useAtomAccessor } from '../lib/utils';

export const MainLayout: ParentComponent = (props) => {
  const bgImg = useAtomAccessor($appearance.bgImg);

  return (
    <>
      <Background imgUrl={bgImg().url} />
      <AppHeader />
      <main class="flex flex-col gap-12 top-2 py-6 items-center w-full min-h-0 relative px-4 z-2 h-full overflow-hidden">
        {props.children}
      </main>
    </>
  );
}

const RootBackground = () => {
  const isLoading = useAtomAccessor(appState.isLoading)

  return (
    <Show when={isLoading()}>
      <Background />
    </Show>
  )
}

export const Wrapper: ParentComponent = (props) => {
  return (
    <div
      data-tauri-drag-region
      class="flex flex-col w-vw h-dvh relative overflow-hidden"
    >
      <RootBackground />
      {props.children}
    </div>
  )
}