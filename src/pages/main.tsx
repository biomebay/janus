import { Icon } from "../shared/ui/icon";
import {
  baseBundleKey, cancelPlay, $dwnld, $content, $game, isCancelled, $playTarget, $prefetch,
  $selectedServer, $serverStatus, serverBundleKey, startPlay, StatusPayload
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

/** Manual pack refresh, disabled while the installed pack matches the server. */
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
  const target = useAtomAccessor($playTarget)
  const states = useAtomAccessor($prefetch.states)
  const messages = useAtomAccessor($prefetch.msg)
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom)

  const currentKey = () =>
    target() ?? Object.values(states()).find((state) => state.running)?.server ?? null
  const current = () => {
    const key = currentKey()
    return key ? states()[key] : undefined
  }

  // Play is never locked by a background install: a launch cancels the prefetch
  // and takes over.
  const preparing = () => {
    const state = current()
    return Boolean(state && (state.running || (!state.ready && !state.error)))
  }

  const noServer = () => Boolean(servers()) && !target()
  const message = () => {
    const key = currentKey()
    return key ? messages()[key] : undefined
  }

  const label = () => {
    if (isDownloading()) return m.main_loading()
    if (noServer()) return m.main_choose_server()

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
        disabled={isDownloading() || noServer()}
        title={preparing() ? message() : undefined}
        class="w-full"
      >
        <Show when={isDownloading() || preparing()}>
          <Icon name="sprite:loader-2" class="w-5 h-5 animate-spin duration-200" />
        </Show>
        <p class="text-xl text-white font-semibold uppercase">
          {label()}
        </p>
      </Button>
      <Show when={preparing() && message()}>
        <p class="text-xs text-gray-400 text-center animate-pulse truncate">{message()}</p>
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
  const states = useAtomAccessor($prefetch.states);
  const percents = useAtomAccessor($prefetch.percent);
  const launching = useAtomAccessor($dwnld.isActive);
  const gamePid = useAtomAccessor($game.pid);

  const contentState = () => {
    const minecraft = props.runtime?.minecraft
    return (
      bundles()[serverBundleKey(props.shortName, minecraft)] ??
      bundles()[`server:${props.shortName}`] ??
      bundles()[baseBundleKey(minecraft)] ??
      "ready"
    )
  };
  const install = () => states()[props.shortName];
  const installing = () => install()?.running === true;
  // A launch cancels the background install on purpose: not a failure.
  const failed = () => {
    const error = install()?.error
    return Boolean(error) && !isCancelled(error)
  };
  const percent = () => Math.round(percents()[props.shortName] ?? 0);
  const locked = () => launching() || Boolean(gamePid());

  const isSelected = () => selected() === props.shortName;
  const handleSelect = () => {
    if (props.available && !locked()) $serverStatus.selected.select(ctx, props.shortName)
  }

  // Downloads start only from an explicit click: selecting a server never
  // installs anything in the background.
  const downloadable = () => props.available && !installing() && !locked() && contentState() !== "ready";
  const download = () => {
    if (!downloadable()) return
    $prefetch.start(ctx, props.shortName)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={!props.available || locked()}
      class="flex shrink-0 flex-col group border-2 cursor-pointer relative overflow-hidden rounded-xl h-36 w-full transition-colors"
      onClick={handleSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          handleSelect()
        }
      }}
      classList={{
        'border-white/80': isSelected(),
        'border-white/10': !isSelected(),
        'cursor-not-allowed opacity-60': !props.available || locked()
      }}
    >
      <div class="flex-1 min-h-0 overflow-hidden w-full">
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

      <Show when={props.runtime?.minecraft}>
        <span class="absolute top-1.5 right-1.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white/80">
          {props.runtime?.minecraft}
        </span>
      </Show>

      <Show when={failed()}>
        <span
          class="absolute top-1.5 left-1.5 rounded-md bg-amber-500 px-1.5 text-xs font-bold text-black"
          title={install()?.error ?? ""}
        >
          !
        </span>
      </Show>

      <div class="flex shrink-0 flex-col px-3 py-2 items-start justify-center w-full bg-black">
        <div class="flex w-full items-center gap-2">
          <p class="flex-1 min-w-0 truncate font-semibold">
            {props.fullname}
          </p>
          <Show when={downloadable()}>
            <span
              role="button"
              tabIndex={0}
              class="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-white transition-colors hover:bg-white/25"
              title={m.main_download_hint()}
              onClick={(event) => {
                event.stopPropagation()
                download()
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  event.stopPropagation()
                  download()
                }
              }}
            >
              {contentState() === "outdated" ? m.main_update() : m.main_download()}
            </span>
          </Show>
        </div>
        <p class="w-full truncate font-medium">
          {installing()
            ? m.main_preparing_percent({ percent: String(percent()) })
            : props.available
              ? m.main_server_players({ count: props.online })
              : m.main_server_offline()}
        </p>
        <Show when={props.available && !installing() && contentState() !== "ready"}>
          <p class="text-xs uppercase text-amber-400">
            {contentState() === "outdated" ? m.main_content_outdated() : m.main_content_missing()}
          </p>
        </Show>
      </div>

      <Show when={installing()}>
        <div class="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div class="h-full bg-green-500 transition-all duration-300" style={{ width: `${percent()}%` }} />
        </div>
      </Show>
    </div>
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
    // Poll while the screen is open so panel hiccups and backend restarts do
    // not wipe the list.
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