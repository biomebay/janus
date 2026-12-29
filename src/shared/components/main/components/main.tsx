import { Icon } from "../../../ui/icon";
import {
  cancelPlay, cancelPrefetch, $dwnld, $content, contentStateFor, $game, isCancelled, $playTarget,
  $prefetch, $serverStatus, startPlay, StatusPayload
} from "../models/main.model";
import { $pack, $packState, $packUpdating } from "../../pack/models/pack.model";
import { formatBytes, formatEta } from "../../../lib/format";
import { useCtx } from "@reatom/npm-solid-js";
import { Component, createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { $newsLatest } from "../../news/models/news.model";
import { Button } from "../../../ui/button";
import { CardWithBorder } from "../../../ui/card-with-border";
import { useAtomAccessor } from "../../../lib/utils";
import { m } from "../../../../paraglide/messages";
import { getLocale } from "../../../../paraglide/runtime";
import { open } from "@tauri-apps/plugin-shell";

const Play = () => {
  const ctx = useCtx()
  const isDownloading = useAtomAccessor($dwnld.isActive)
  const cancelling = useAtomAccessor($dwnld.cancelling)
  const gamePid = useAtomAccessor($game.pid)
  const target = useAtomAccessor($playTarget)

  createEffect(() => {
    target()
    $content.check(ctx)
  })

  onMount(() => {
    $game.refresh(ctx)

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
    <div class="flex shrink-0 items-center gap-2">
      <Show when={gamePid()} fallback={<PlayButton />}>
        <Button
          variant="destructive"
          class="h-11 w-56 font-semibold"
          onClick={() => $game.kill(ctx)}
        >
          <p class="text-base font-semibold">
            {m.main_exit_game()}
          </p>
        </Button>
      </Show>
      <Show when={isDownloading() && !cancelling()}>
        <Button
          variant="destructive"
          class="size-11 p-0"
          title={m.main_cancel()}
          aria-label={m.main_cancel()}
          onClick={() => cancelPlay(ctx)}
        >
          <Icon name="sprite:player-pause" class="w-6 h-6" />
        </Button>
      </Show>
    </div>
  )
}

const PackStatus = () => {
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

  const dotClass = () => {
    if (updating()) return "bg-neutral-400"
    if (isCurrent()) return "bg-green-400"
    return check() ? "bg-gold" : "bg-neutral-600"
  }

  return (
    <div class="flex min-w-0 items-center gap-2">
      <span class={`size-2 shrink-0 rounded-full ${dotClass()}`} />
      <p class="min-w-0 flex-1 truncate text-xs text-neutral-300" title={title()}>
        {title()}
      </p>
      <button
        type="button"
        class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-800
          text-neutral-300 duration-150 hover:bg-neutral-700 hover:text-neutral-50
          disabled:pointer-events-none disabled:opacity-40"
        disabled={isCurrent() || updating()}
        title={m.main_pack_refresh()}
        aria-label={m.main_pack_refresh()}
        onClick={() => $pack.update(ctx)}
      >
        <Show when={updating()} fallback={<span class="text-sm leading-none">↻</span>}>
          <Icon name="sprite:loader-2" class="size-3.5 animate-spin duration-200" />
        </Show>
      </button>
    </div>
  )
}

const PlayButton = () => {
  const ctx = useCtx()
  const isDownloading = useAtomAccessor($dwnld.isActive)
  const contentState = useAtomAccessor($content.state)
  const target = useAtomAccessor($playTarget)
  const states = useAtomAccessor($prefetch.states)
  const percents = useAtomAccessor($prefetch.percent)
  const messages = useAtomAccessor($prefetch.msg)
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom)

  const currentKey = () =>
    target() ?? Object.values(states()).find((state) => state.running)?.server ?? null
  const current = () => {
    const key = currentKey()
    return key ? states()[key] : undefined
  }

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
    if (preparing()) {
      const key = currentKey()
      const percent = key ? Math.round(percents()[key] ?? 0) : 0
      return percent > 0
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

  const handleClick = () => {
    const key = target()
    if (!key || isDownloading() || preparing()) return

    if (contentState() === "ready") {
      startPlay(ctx)
      return
    }

    $prefetch.start(ctx, key)
  }

  return (
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <Button
          data-main-action
          onClick={handleClick}
          variant="success"
          disabled={isDownloading() || preparing() || noServer()}
          title={preparing() ? message() : undefined}
          class="h-11 w-56 gap-2 font-semibold"
        >
          <Show when={isDownloading() || preparing()}>
            <Icon name="sprite:loader-2" class="w-5 h-5 animate-spin duration-200" />
          </Show>
          <p class="text-base text-neutral-50 font-semibold">
            {label()}
          </p>
        </Button>
        <Show when={preparing() && !isDownloading()}>
          <Button
            variant="destructive"
            class="size-11 p-0"
            title={m.main_cancel()}
            aria-label={m.main_cancel()}
            onClick={() => cancelPrefetch(ctx)}
          >
            <Icon name="sprite:player-pause" class="w-6 h-6" />
          </Button>
        </Show>
      </div>
      <Show when={preparing() && message()}>
        <p class="max-w-56 truncate text-center text-xs text-neutral-400 animate-pulse">
          {message()}
        </p>
      </Show>
    </div>
  )
}

const PercentLine: Component<{ percent: number }> = (props) => {
  return (
    <div class="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
      <div
        class="bg-green-400 h-full transition-all duration-200 ease-out"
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
    const totalBytes = total()
    const receivedBytes = received()
    const speed = bytesPerSecond()
    if (!totalBytes || !receivedBytes || !speed) return null
    return formatEta((totalBytes - receivedBytes) / speed)
  }

  return (
    <Show when={isDownloading()}>
      <div class="w-full flex flex-col gap-2 transition-all duration-300">
        <p class="text-sm text-neutral-200 animate-pulse">{msg()}</p>
        <PercentLine percent={percent()} />
        <div class="flex justify-between text-xs text-neutral-400">
          <span>
            <Show when={total()}>
              {formatBytes(received())} / {formatBytes(total())}
              {"  ·  "}
            </Show>
            {speed() ?? ""}
          </span>
          <Show when={eta()}>
            {(etaText) => <span>{m.download_eta({ eta: etaText() })}</span>}
          </Show>
        </div>
      </div>
    </Show>
  )
}

const NewsTile = () => {
  const news = useAtomAccessor($newsLatest)
  const [failedImage, setFailedImage] = createSignal(false)

  const hasImage = (url?: string | null) => Boolean(url) && !failedImage()

  return (
    <Show when={news()}>
      {(data) => (
        <CardWithBorder class="w-72 shrink-0" contentClass="p-0">
          <button
            type="button"
            class="group flex size-full min-h-0 flex-1 flex-col text-left
              focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green-400"
            onClick={() => open(`${import.meta.env.VITE_APP_URL}/news/${data().id}`)}
          >
            <div class="relative min-h-32 w-full flex-1 overflow-hidden bg-neutral-800">
              <Show
                when={hasImage(data().imageUrl)}
                fallback={
                  <div class="flex size-full items-center justify-center bg-linear-to-br from-neutral-800 to-neutral-900">
                    <img src="/favicon-96x96.png" alt="" class="size-10 opacity-70" />
                  </div>
                }
              >
                <img
                  src={data().imageUrl}
                  alt=""
                  class="size-full object-cover duration-300 group-hover:scale-[1.03]"
                  onError={() => setFailedImage(true)}
                />
              </Show>
              <div class="absolute inset-0 bg-linear-to-t from-neutral-950/80 via-transparent to-transparent" />
              <span class="absolute left-3 top-3 rounded-full bg-neutral-900/80 px-2.5 py-1
              text-xs font-medium text-neutral-300">
                {m.main_news_label()}
              </span>
            </div>
            <div class="flex shrink-0 flex-col gap-2 p-4">
              <p class="line-clamp-2 text-base font-semibold leading-5 text-neutral-50">
                {data().title}
              </p>
              <span class="inline-flex items-center gap-1 text-sm font-medium
              text-green-400 duration-150 group-hover:text-green-300">
                {m.news_read_more()} <span aria-hidden="true">→</span>
              </span>
            </div>
          </button>
        </CardWithBorder>
      )}
    </Show>
  )
}

const ServerHero = () => {
  const target = useAtomAccessor($playTarget)
  const data = useAtomAccessor($serverStatus.fetch.dataAtom)
  const contentState = useAtomAccessor($content.state)

  const server = () => {
    const key = target()
    return key ? data()?.servers?.[key] ?? null : null
  }

  const chips = (server: StatusPayload) => [
    server.runtime?.minecraft,
    [server.runtime?.loader, server.runtime?.loaderVersion].filter(Boolean).join(" "),
    server.runtime?.javaMajor ? `Java ${server.runtime.javaMajor}` : null,
  ].filter((chip): chip is string => Boolean(chip))

  const statusText = () => {
    if (contentState() === "outdated") return m.main_content_outdated()
    if (contentState() === "missing") return m.main_content_missing()
    return m.main_ready()
  }

  return (
    <Show
      when={server()}
      fallback={
        <CardWithBorder class="flex min-w-0 flex-1" contentClass="flex flex-col items-center justify-center gap-1 p-5 text-center">
          <p class="text-lg font-semibold text-neutral-50">{m.main_choose_server()}</p>
          <p class="text-sm text-neutral-400">{m.main_choose_server_hint()}</p>
        </CardWithBorder>
      }
    >
      {(srv) => (
        <CardWithBorder class="flex min-w-0 flex-1" contentClass="relative flex flex-col justify-between overflow-hidden p-5">
          <Show when={srv().thumbnail}>
            <img
              src={srv().thumbnail}
              alt=""
              draggable={false}
              class="pointer-events-none absolute inset-0 size-full select-none object-cover opacity-60"
            />
          </Show>
          <div class="absolute inset-0 bg-linear-to-t from-neutral-950 via-neutral-950/75 to-neutral-950/25" />
          <div class="relative z-1 flex items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col gap-1">
              <span class="text-xs font-medium text-neutral-400">
                {m.main_selected_server()}
              </span>
              <h2 class="truncate text-xl font-semibold leading-6 text-neutral-50">
                {srv().fullname}
              </h2>
              <div class="flex flex-wrap items-center gap-2 text-xs text-neutral-300">
                <span class="inline-flex items-center gap-1.5">
                  <span class={`size-1.5 rounded-full ${srv().available ? "bg-green-400" : "bg-neutral-500"}`} />
                  {srv().available
                    ? m.main_players_ratio({ online: String(srv().online), max: String(srv().max ?? 0) })
                    : m.main_server_offline()}
                </span>
                <For each={chips(srv())}>
                  {(chip) => (
                    <span class="rounded-lg bg-neutral-800 px-2 py-1 text-xs font-medium text-neutral-300">
                      {chip}
                    </span>
                  )}
                </For>
              </div>
            </div>
            <span
              class={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium leading-none
                ${contentState() === "ready"
                  ? "bg-green-600/15 text-green-300"
                  : "bg-gold/15 text-gold"}`}
            >
              <span class={`size-1.5 rounded-full ${contentState() === "ready" ? "bg-green-400" : "bg-gold"}`} />
              {statusText()}
            </span>
          </div>
          <p class="relative z-1 max-w-2xl text-sm leading-5 text-neutral-400 line-clamp-3">
            {srv().description ?? m.main_no_description()}
          </p>
        </CardWithBorder>
      )}
    </Show>
  )
}

const ServersListItem: Component<StatusPayload & { shortName: string }> = (props) => {
  const ctx = useCtx();
  const selected = useAtomAccessor($serverStatus.selected);
  const bundlesByServer = useAtomAccessor($content.byServer);
  const states = useAtomAccessor($prefetch.states);
  const percents = useAtomAccessor($prefetch.percent);
  const launching = useAtomAccessor($dwnld.isActive);
  const gamePid = useAtomAccessor($game.pid);

  const contentState = () =>
    contentStateFor(bundlesByServer()[props.shortName] ?? {}, props.shortName, props.runtime?.minecraft)

  const install = () => states()[props.shortName];
  const installing = () => install()?.running === true;
  const failed = () => {
    const error = install()?.error
    return Boolean(error) && !isCancelled(error)
  };
  const percent = () => Math.round(percents()[props.shortName] ?? 0);
  const locked = () => launching() || Boolean(gamePid());

  const isSelected = () => selected() === props.shortName;
  const handleSelect = () => {
    if (!props.available || locked()) return
    $serverStatus.selected.select(ctx, props.shortName)

    const state = states()[props.shortName]
    if (!state?.running && !state?.ready && !state?.error) {
      $prefetch.start(ctx, props.shortName)
    }
  }

  const downloadable = () =>
    props.available && !installing() && !locked() && contentState() !== "ready";
  const download = () => {
    if (!downloadable()) return
    $prefetch.start(ctx, props.shortName)
  }

  return (
    <div
      data-server-card
      class="group relative h-36 w-full shrink-0 overflow-hidden rounded-xl border
        transition-colors duration-150"
      classList={{
        'border-green-500/70': isSelected(),
        'border-neutral-800/60 hover:border-neutral-700/70': !isSelected()
      }}
    >
      <button
        type="button"
        aria-disabled={!props.available || locked()}
        class="flex size-full flex-col text-left focus-visible:outline-none
          focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-400"
        onClick={handleSelect}
      >
        <div class="relative h-20 w-full overflow-hidden bg-neutral-900">
          <Show
            when={props.thumbnail}
            fallback={
              <div class="flex size-full items-center justify-center bg-linear-to-br from-neutral-900 to-neutral-950">
                <img src="/favicon-96x96.png" alt="" class="size-8 opacity-60" />
              </div>
            }
          >
            <img
              src={props.thumbnail}
              alt={props.fullname}
              class="size-full object-cover duration-300"
              classList={{
                'grayscale-0': isSelected(),
                'grayscale group-hover:grayscale-0': !isSelected(),
              }}
            />
          </Show>
          <div class="absolute inset-0 bg-linear-to-t from-neutral-950/90 via-neutral-950/20 to-neutral-950/10" />
          <Show when={props.runtime?.minecraft}>
            <span class="absolute right-2 top-2 rounded-md bg-neutral-900/80 px-2 py-0.5
              text-xs font-medium text-neutral-200">
              {props.runtime?.minecraft}
            </span>
          </Show>
          <Show when={failed()}>
            <span
              class="absolute left-2 top-2 rounded-md bg-gold px-1.5 text-xs font-bold text-neutral-950"
              title={install()?.error ?? ""}
            >
              !
            </span>
          </Show>
          <Show when={!props.available}>
            <span class="absolute left-2 top-2 rounded-md bg-neutral-900/80 px-2 py-0.5
              text-xs font-medium text-neutral-400">
              {m.main_server_offline()}
            </span>
          </Show>
        </div>
        <div
          class="flex flex-1 flex-col justify-center gap-0.5 bg-neutral-900 px-3 py-2"
          classList={{ 'pr-16': downloadable() }}
        >
          <div class="flex w-full items-center gap-2">
            <p class="flex-1 min-w-0 truncate text-sm font-semibold leading-5 text-neutral-50">
              {props.fullname}
            </p>
          </div>
          <p class="w-full truncate text-xs text-neutral-400">
            {installing()
              ? m.main_preparing_percent({ percent: String(percent()) })
              : props.available
                ? m.main_server_players({ count: String(props.online) })
                : m.main_server_offline()
            }
          </p>
          <Show when={props.available && !installing() && contentState() !== "ready"}>
            <p class="text-xs font-medium text-gold">
              {contentState() === "outdated" ? m.main_content_outdated() : m.main_content_missing()}
            </p>
          </Show>
        </div>
      </button>
      <Show when={downloadable()}>
        <button
          type="button"
          class="absolute bottom-2 right-2 rounded-lg bg-neutral-800 px-2 py-1 text-xs
            font-medium text-neutral-50 duration-150 hover:bg-neutral-700
            focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
          title={m.main_download_hint()}
          onClick={(event) => {
            event.stopPropagation()
            download()
          }}
        >
          {contentState() === "outdated" ? m.main_update() : m.main_download()}
        </button>
      </Show>
      <Show when={installing()}>
        <div class="absolute bottom-0 left-0 right-0 h-1 bg-neutral-800">
          <div class="h-full bg-green-500 transition-all duration-300" style={{ width: `${percent()}%` }} />
        </div>
      </Show>
    </div>
  )
}

const ServersList = () => {
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom)

  return (
    <div class="flex min-h-0 h-full w-60 shrink-0 flex-col scrollable gap-3 overflow-y-auto pr-1">
      <Show
        when={servers()}
        fallback={
          <div class="flex flex-col gap-3">
            <For each={[0, 1, 2]}>
              {() => <div class="h-36 w-full rounded-xl border border-neutral-800/60 bg-neutral-900/50 animate-pulse" />}
            </For>
          </div>
        }
      >
        {(data) => (
          <For each={Object.entries(data().servers ?? {})}>
            {([sn, val]) => <ServersListItem shortName={sn} {...val} />}
          </For>
        )}
      </Show>
    </div>
  )
}

const ActionPanel = () => {
  const isDownloading = useAtomAccessor($dwnld.isActive)

  return (
    <CardWithBorder contentClass="flex items-center justify-between gap-4 p-3 pl-4">
      <div class="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <Show when={isDownloading()} fallback={<PackStatus />}>
          <DownloadResult />
        </Show>
      </div>
      <Play />
    </CardWithBorder>
  )
}

const STATUS_REFRESH_MS = 60_000

export const Main = () => {
  const ctx = useCtx()

  onMount(() => {
    const timer = setInterval(() => $serverStatus.fetch(ctx), STATUS_REFRESH_MS)

    onCleanup(() => {
      clearInterval(timer)
    })
  })

  return (
    <div class="relative flex h-full w-full items-start justify-center gap-4">
      <ServersList />
      <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-4 h-full">
        <div class="flex min-h-0 flex-1 gap-4 w-full">
          <ServerHero />
          <NewsTile />
        </div>
        <ActionPanel />
      </div>
    </div>
  )
}
