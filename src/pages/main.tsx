import { Icon } from "../shared/ui/icon";
import {
  cancelPlay, $dwnld, $content, $game, $playTarget, $prefetch, $selectedServer, $serverStatus,
  startPlay, StatusPayload
} from "../shared/components/main.model";
import { $pack, $packState, $packUpdating } from "../shared/components/pack.model";
import { formatBytes, formatEta } from "../shared/lib/format";
import { useCtx } from "@reatom/npm-solid-js";
import { Component, createEffect, For, onCleanup, onMount, Show } from "solid-js";
import { $newsLatest } from "../shared/components/news.model";
import { NewsListCard } from "./news";
import { Button } from "../shared/ui/button";
import { useAtomAccessor } from "../shared/lib/utils";
import { m } from "../paraglide/messages";
import { getLocale } from "../paraglide/runtime";

const Play = () => {
  const ctx = useCtx()
  const isDownloading = useAtomAccessor($dwnld.isActive)
  const cancelling = useAtomAccessor($dwnld.cancelling)
  const gamePid = useAtomAccessor($game.pid)
  const target = useAtomAccessor($playTarget)

  // Content status depends on the selected server, so it is re-checked on change.
  createEffect(() => {
    target()
    $content.check(ctx)
  })

  onMount(() => {
    $game.refresh(ctx)

    // Tauri events do the real work; polling is only a safety net for a missed
    // event and is throttled while the window is hidden.
    const timer = setInterval(() => $game.refresh(ctx), 5000)
    const onVisible = () => {
      if (document.visibilityState === "visible") $game.refresh(ctx)
    }

    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onVisible)

    onCleanup(() => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onVisible)
    })
  })

  return (
    <div class="flex gap-2 items-center">
      <Show when={gamePid()} fallback={<PlayButton />}>
        <Button
          variant="destructive"
          class="w-60"
          onClick={() => $game.kill(ctx)}
        >
          <p class="text-xl text-white font-semibold uppercase">
            {m.main_exit_game()}
          </p>
        </Button>
      </Show>
      <Show when={isDownloading() && !cancelling()}>
        <Button variant="destructive" class="aspect-square p-0" onClick={() => cancelPlay(ctx)}>
          <Icon name="sprite:player-pause" class="w-6 h-6" />
        </Button>
      </Show>
      <PackRefresh />
    </div>
  )
}

/**
 * Manual resource pack refresh: disabled while the installed pack matches the
 * server, the tooltip tells when it was installed last.
 */
const PackRefresh = () => {
  const ctx = useCtx()
  const check = useAtomAccessor($packState.check)
  const updating = useAtomAccessor($packUpdating)

  const isCurrent = () => check()?.status === "current"

  const installedAt = () => {
    const state = check()
    if (!state) return null
    if (state.status === "current") return state.meta.installedAt ?? null
    if (state.status === "outdated") return state.currentInstalledAt ?? null
    return null
  }

  const title = () => {
    const state = check()
    if (updating()) return m.main_pack_updating()
    if (!state) return m.main_pack_checking()

    const since = installedAt()
    const when = since
      ? m.main_pack_since({ date: new Date(since * 1000).toLocaleString(getLocale()) })
      : ""

    if (state.status === "current") return m.main_pack_current({ since: when })
    if (state.status === "outdated") {
      return state.currentVersion
        ? m.main_pack_update_available({ since: when })
        : m.main_pack_missing()
    }
    return m.main_pack_unknown()
  }

  return (
    <Button
      variant="default"
      class="aspect-square p-0"
      disabled={isCurrent() || updating()}
      title={title()}
      onClick={() => $pack.update(ctx)}
    >
      <Show when={updating()} fallback={<p class="text-lg leading-none">↻</p>}>
        <Icon name="sprite:loader-2" class="w-5 h-5 animate-spin duration-200" />
      </Show>
    </Button>
  )
}

const PlayButton = () => {
  const ctx = useCtx()
  const isDownloading = useAtomAccessor($dwnld.isActive)
  const contentState = useAtomAccessor($content.state)
  const prefetchRunning = useAtomAccessor($prefetch.running)
  const prefetchReady = useAtomAccessor($prefetch.ready)
  const prefetchError = useAtomAccessor($prefetch.error)
  const prefetchMsg = useAtomAccessor($prefetch.msg)
  const prefetchPercent = useAtomAccessor($prefetch.percent)

  // Play stays locked until the default server is installed. A failed prefetch
  // unlocks it: the launch retries and surfaces the real error.
  const preparing = () => !prefetchReady() && !prefetchError()

  const label = () => {
    if (isDownloading()) return m.main_loading()
    if (preparing() || prefetchRunning()) {
      const percent = Math.round(prefetchPercent())
      return percent > 0 && percent < 100
        ? m.main_preparing_percent({ percent: String(percent) })
        : m.main_preparing()
    }

    switch (contentState()) {
      case "missing":
        return m.main_install()
      case "outdated":
        return m.main_update()
      default:
        return m.main_play()
    }
  }

  return (
    <div class="flex flex-col gap-1 w-60">
      <Button
        onClick={() => startPlay(ctx)}
        variant="success"
        disabled={isDownloading() || preparing()}
        title={prefetchRunning() ? prefetchMsg() : undefined}
        class="w-full"
      >
        <Show when={isDownloading() || preparing()}>
          <Icon name="sprite:loader-2" class="w-5 h-5 animate-spin duration-200" />
        </Show>
        <p class="text-xl text-white font-semibold uppercase">
          {label()}
        </p>
      </Button>
      <Show when={preparing() && prefetchMsg()}>
        <p class="text-xs text-gray-400 text-center animate-pulse truncate">{prefetchMsg()}</p>
      </Show>
    </div>
  )
}

const PercentLine: Component<{ percent: number }> = (props) => {
  return (
    <div class="w-full bg-black/40 h-2 rounded-full overflow-hidden">
      <div
        class="bg-green-500 h-full transition-all duration-200 ease-out"
        style={{ width: `${props.percent}%` }}
      />
    </div>
  )
}

const DownloadResult = () => {
  const isDownloading = useAtomAccessor($dwnld.isActive)
  const percent = useAtomAccessor($dwnld.percent)
  const msg = useAtomAccessor($dwnld.msg)
  const received = useAtomAccessor($dwnld.received)
  const total = useAtomAccessor($dwnld.total)
  const bytesPerSecond = useAtomAccessor($dwnld.bytesPerSecond)

  const speed = () => bytesPerSecond()
    ? m.unit_per_second({ value: formatBytes(bytesPerSecond()) })
    : null
  const eta = () => {
    if (!total() || !received() || !bytesPerSecond()) return null
    return formatEta((total()! - received()!) / bytesPerSecond()!)
  }

  return (
    <Show when={isDownloading()}>
      <div class="w-full flex flex-col gap-2 transition-all duration-300">
        <p class="text-sm text-gray-300 animate-pulse">{msg()}</p>
        <PercentLine percent={percent()} />
        <div class="flex justify-between text-xs text-gray-400">
          <span>
            <Show when={total()}>
              {formatBytes(received())} / {formatBytes(total())}
              {"  ·  "}
            </Show>
            {speed() ?? ""}
          </span>
          <Show when={eta()}>
            <span>{m.download_eta({ eta: eta()! })}</span>
          </Show>
        </div>
      </div>
    </Show>
  )
}

const LatestNews = () => {
  const news = useAtomAccessor($newsLatest)

  return (
    <div class="flex w-3/5 h-full">
      <Show when={news()}>
        {(data) => (
          <NewsListCard id={data().id} imageUrl={data().imageUrl} title={data().title} />
        )}
      </Show>
    </div>
  )
}

const ServerDesc = () => {
  const selected = useAtomAccessor($selectedServer);;

  return (
    <Show when={selected()}>
      {(data) => (
        <div class="flex rounded-2xl p-4 overflow-hidden bg-neutral-900 h-full w-2/5">
          <p class="text-white text-lg leading-6 font-medium tracking-normal">
            {data().description ?? m.main_no_description()}
          </p>
        </div>
      )}
    </Show>
  )
}

const ServersListItem: Component<StatusPayload & { shortName: string }> = (props) => {
  const ctx = useCtx();
  const selected = useAtomAccessor($serverStatus.selected);
  const bundles = useAtomAccessor($content.bundles);

  const contentState = () => bundles()[`server:${props.shortName}`] ?? "ready";

  const isSelected = () => selected() === props.shortName;
  const handleSelect = () => {
    if (props.available) $serverStatus.selected.select(ctx, props.shortName)
  }

  return (
    <button
      type="button"
      disabled={!props.available}
      class="flex flex-col group border-2 cursor-pointer relative overflow-hidden rounded-xl h-36 transition-colors"
      onClick={handleSelect}
      classList={{
        'border-white/80': isSelected(),
        'border-white/10': !isSelected(),
        'cursor-not-allowed opacity-60': !props.available
      }}
    >
      <div class="h-18 overflow-hidden w-full">
        <img
          src={props.thumbnail}
          alt={props.fullname}
          class="object-cover h-full w-full"
          classList={{
            'grayscale-0': isSelected(),
            'grayscale': !isSelected()
          }}
        />
      </div>
      <div class="flex flex-col p-2 items-start justify-center w-full bg-black h-18">
        <p class="font-semibold">
          {props.fullname}
        </p>
        <p class="font-medium">
          {props.available ? m.main_server_players({ count: props.online }) : m.main_server_offline()}
        </p>
        <Show when={props.available && contentState() !== "ready"}>
          <p class="text-xs uppercase text-amber-400">
            {contentState() === "outdated" ? m.main_content_outdated() : m.main_content_missing()}
          </p>
        </Show>
      </div>
    </button>
  )
}

const ServersList = () => {
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom)

  return (
    <div class="flex flex-col min-h-0 scrollable gap-4 h-full w-[20%] min-w-[220px] overflow-y-auto">
      <Show when={servers()}>
        {(data) => (
          <For each={Object.entries(data().servers!)}>
            {([sn, val]) => <ServersListItem shortName={sn} {...val} />}
          </For>
        )}
      </Show>
    </div>
  )
}

const STATUS_REFRESH_MS = 60_000

export const Main = () => {
  const ctx = useCtx()

  onMount(() => {
    // The list must survive panel hiccups and backend restarts, so it is polled
    // while the screen is open instead of being fetched once per session.
    const timer = setInterval(() => $serverStatus.fetch(ctx), STATUS_REFRESH_MS)
    const onVisible = () => {
      if (document.visibilityState === "visible") $serverStatus.fetch(ctx)
    }

    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onVisible)

    onCleanup(() => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onVisible)
    })
  })

  return (
    <div class="flex items-start gap-4 relative h-full justify-center w-full">
      <ServersList />
      <div class="flex flex-col gap-6 flex-1 min-w-0 h-full justify-end">
        <div class="flex w-full gap-4 h-full">
          <ServerDesc />
          <LatestNews />
        </div>
        <DownloadResult />
        <Play />
      </div>
    </div>
  )
}