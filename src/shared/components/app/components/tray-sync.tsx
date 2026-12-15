import { createEffect, onCleanup, onMount } from "solid-js"
import { useCtx } from "@reatom/npm-solid-js"
import { invoke } from "@tauri-apps/api/core"
import { listenEvent } from "../../../lib/events"
import {
  $content, $dwnld, $game, $playTarget, $prefetch, $serverStatus,
} from "../../main/models/main.model"
import { $authReady } from "../models/app.model"
import { redirectToAuth, session } from "../../auth/models/auth.model"
import { useAtomAccessor } from "../../../lib/utils"
import { offline } from "../../../lib/client"

/** Keeps the Rust tray menu in sync with the current launcher state. */
export const TraySync = () => {
  const ctx = useCtx()
  const servers = useAtomAccessor($serverStatus.fetch.dataAtom)
  const selected = useAtomAccessor($serverStatus.selected)
  const target = useAtomAccessor($playTarget)
  const prefetchStates = useAtomAccessor($prefetch.states)
  const prefetchPercents = useAtomAccessor($prefetch.percent)
  const downloading = useAtomAccessor($dwnld.isActive)
  const gamePid = useAtomAccessor($game.pid)
  const contentState = useAtomAccessor($content.state)
  const statusError = useAtomAccessor($serverStatus.fetch.errorAtom)
  const authReady = useAtomAccessor($authReady)
  const isOffline = offline

  let timer: ReturnType<typeof setTimeout> | undefined

  createEffect(() => {
    const data = servers()
    const selectedId = selected()
    const playTarget = target()
    const states = prefetchStates()
    const percents = prefetchPercents()
    const isDownloading = downloading()
    const pid = gamePid()
    const content = contentState()
    const error = statusError()
    const ready = authReady()
    const disconnected = isOffline()
    const auth = session()

    clearTimeout(timer)
    if (!ready) return

    timer = setTimeout(() => {
      const list = data?.servers
        ? Object.entries(data.servers).map(([id, server]) => ({
          id,
          name: server.fullname,
          online: server.online ?? 0,
          max: server.max ?? 0,
          available: Boolean(server.available),
        }))
        : []

      const selectedKey = selectedId && data?.servers?.[selectedId]?.available
        ? selectedId
        : playTarget
      const selectedName = selectedKey && data?.servers?.[selectedKey]
        ? data.servers[selectedKey].fullname
        : null

      const nickname = auth.nickname
      const authenticated = auth.authenticated && nickname.length > 0

      const preparingEntry = Object.values(states).find((state) =>
        state.running || (!state.ready && !state.error && Boolean(state.server))
      )
      const preparingId = preparingEntry?.server ?? null
      const preparingName = preparingId && data?.servers?.[preparingId]
        ? data.servers[preparingId].fullname
        : preparingId

      let statusKind = "idle"
      let statusServer: string | null = selectedName
      let statusPercent: number | null = null

      if (pid) {
        statusKind = "game"
      } else if (preparingEntry) {
        statusKind = "preparing"
        statusServer = preparingName
        statusPercent = Math.round(percents[preparingId ?? ""] ?? 0)
      } else if (isDownloading) {
        statusKind = "loading"
      } else if (disconnected || error) {
        statusKind = "offline"
        statusServer = null
      } else if (selectedKey && data?.servers?.[selectedKey]?.available && content === "ready") {
        statusKind = "ready"
      } else {
        statusServer = null
      }

      invoke("tray_sync", {
        payload: {
          authenticated,
          nickname,
          selectedServer: selectedKey,
          servers: list,
          statusKind,
          statusServer,
          statusPercent,
        },
      }).catch(() => undefined)
    }, 250)
  })

  onMount(() => {
    const stopSelect = listenEvent<string>("tray-select-server", (payload) => {
      if (payload) $serverStatus.selected.select(ctx, payload)
    })
    const stopLogin = listenEvent("tray-login", () => {
      redirectToAuth()
    })

    onCleanup(() => {
      clearTimeout(timer)
      stopSelect()
      stopLogin()
    })
  })

  return null
}
