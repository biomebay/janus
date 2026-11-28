import { useCtx } from "@reatom/npm-solid-js";
import { Component, For, onCleanup, onMount, Show } from "solid-js";
import { LoaderSpin } from "../shared/ui/loader";
import { $news, NewsPayload, $newsState } from "../shared/components/news.model";
import { open } from '@tauri-apps/plugin-shell';
import { useAtomAccessor } from "../shared/lib/utils";
import { m } from "../paraglide/messages";

export const NewsListCard: Component<Pick<NewsPayload, "id" | "imageUrl" | "title">> = (props) => {
  return (
    <div class='flex shrink-0 flex-col bg-neutral-900 text-white rounded-2xl w-full overflow-hidden'>
      <img
        src={props.imageUrl}
        alt={props.title}
        class='select-none object-cover h-72 w-full'
        loading='lazy'
      />
      <div class='flex flex-col w-full h-full p-4'>
        <p class='font-semibold text-xl'>
          {props.title}
        </p>
        <button
          class='w-fit text-[14px] text-neutral-400 font-semibold cursor-pointer hover:underline'
          onClick={() => open(`${import.meta.env.VITE_APP_URL}/news/${props.id}`)}
        >
          {m.news_read_more()}
        </button>
      </div>
    </div>
  )
}

const NewsList = () => {
  const ctx = useCtx()
  const status = useAtomAccessor($news.fetch.statusesAtom)
  const newsData = useAtomAccessor($news.fetch.dataAtom)

  onMount(() => {
    // The list may have been fetched (and failed) during app init, so make the
    // tab self-sufficient: always ensure there is data when it is opened.
    if (!newsData()) $news.fetch(ctx).catch(() => undefined)
  })

  return (
    <Show when={!status().isPending} fallback={<LoaderSpin />}>
      <div class='flex flex-col w-full gap-4'>
        <For each={newsData()?.data}>
          {(item) => <NewsListCard {...item} />}
        </For>
      </div>
    </Show>
  )
}

const NewsLoaderItem = () => {
  const ctx = useCtx();
  let loaderRef: HTMLDivElement | undefined;

  onMount(() => {
    if (!loaderRef) return;

    const observer = new IntersectionObserver(([entry]) => {
      $newsState.inView(ctx, entry.isIntersecting);
    });

    observer.observe(loaderRef);
    onCleanup(() => observer.disconnect());
  });

  return <div ref={loaderRef} class="h-1 min-h-1 w-full" />;
}

export const News = () => {
  return (
    <div class='flex flex-col overflow-y-auto pr-2 scrollable w-[60%] h-full min-h-0'>
      <NewsList />
      <NewsLoaderItem />
    </div>
  )
}