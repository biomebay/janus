import { useCtx } from "@reatom/npm-solid-js"
import { createEffect, For, Show } from "solid-js"
import { $dwnld, $game, $playTarget, $prefetch } from "../../main/models/main.model"
import { $settings } from "../models/settings.model"
import {
  $profile, PROFILE_PRESETS,
  type ProfileOptions, type ProfilePresetName, type SaveBackup, type SaveInfo
} from "../models/profile.model"
import { Button } from "../../../ui/button"
import { Icon } from "../../../ui/icon"
import { Slider, SliderFill, SliderThumb, SliderTrack } from "../../../ui/slider"
import { useAtomAccessor } from "../../../lib/utils"
import { formatBytes } from "../../../lib/format"
import { m } from "../../../../paraglide/messages"
import { getLocale } from "../../../../paraglide/runtime"

const SliderRow = (props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format?: (value: number) => string
  disabled?: boolean
  onChange: (value: number) => void
}) => (
  <div class="flex flex-col gap-2 w-full">
    <Slider
      class="flex flex-col gap-2 px-1 w-full"
      minValue={props.min}
      maxValue={props.max}
      step={props.step}
      value={[props.value]}
      disabled={props.disabled}
      onChange={(value) => props.onChange(value[0] ?? props.value)}
    >
      <SliderTrack>
        <SliderFill />
        <SliderThumb />
      </SliderTrack>
      <div class="flex items-center justify-between w-full text-sm">
        <span class="text-white/80">{props.label}</span>
        <span class="text-white font-medium">
          {props.format ? props.format(props.value) : props.value}
        </span>
      </div>
    </Slider>
  </div>
)

type ChoiceOption = { value: string, label: string }

const ChoiceRow = (props: {
  label: string
  value: string
  options: ChoiceOption[]
  disabled?: boolean
  onChange: (value: string) => void
}) => (
  <div class="flex flex-col gap-2 w-full">
    <span class="text-sm text-white/80">{props.label}</span>
    <div class="flex flex-wrap gap-2">
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            disabled={props.disabled}
            aria-pressed={props.value === option.value}
            class="rounded-lg px-3 py-1.5 text-xs font-medium duration-150
              disabled:cursor-not-allowed disabled:opacity-50
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
            classList={{
              "bg-green-600 text-white": props.value === option.value,
              "bg-neutral-800 text-neutral-300 hover:bg-neutral-700": props.value !== option.value,
            }}
            onClick={() => props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  </div>
)

const formatDate = (seconds: number) => {
  if (!seconds) return "—"
  return new Date(seconds * 1000).toLocaleString(getLocale() === "ru" ? "ru-RU" : "en-US")
}

const SaveRow = (props: { save: SaveInfo }) => (
  <div class="flex items-center justify-between gap-3 rounded-lg bg-neutral-800/60 px-3 py-2 text-sm">
    <span class="min-w-0 truncate text-white">{props.save.name}</span>
    <span class="shrink-0 text-xs text-white/50">{formatBytes(props.save.size)}</span>
  </div>
)

const BackupRow = (props: {
  backup: SaveBackup
  disabled: boolean
  busy: boolean
  onRestore: () => void
}) => (
  <div class="flex items-center justify-between gap-3 rounded-lg bg-neutral-800/60 px-3 py-2 text-sm">
    <div class="flex min-w-0 flex-col gap-0.5">
      <span class="truncate text-white">{formatDate(props.backup.createdAt)}</span>
      <span class="text-xs text-white/50">
        {m.profile_backup_meta({
          saves: props.backup.saves,
          size: formatBytes(props.backup.size),
        })}
      </span>
    </div>
    <Button
      type="button"
      size="sm"
      class="h-8 shrink-0 px-3"
      disabled={props.disabled}
      onClick={props.onRestore}
    >
      {props.busy ? m.profile_restoring() : m.profile_restore()}
    </Button>
  </div>
)

export const ServerProfilePanel = () => {
  const ctx = useCtx()
  const target = useAtomAccessor($playTarget)
  const isOpen = useAtomAccessor($settings.isOpen)
  const data = useAtomAccessor($profile.data)
  const draft = useAtomAccessor($profile.draft)
  const fetchStatus = useAtomAccessor($profile.fetch.statusesAtom)
  const saveStatus = useAtomAccessor($profile.save.statusesAtom)
  const resetStatus = useAtomAccessor($profile.reset.statusesAtom)
  const folderStatus = useAtomAccessor($profile.openFolder.statusesAtom)
  const backupStatus = useAtomAccessor($profile.backupSaves.statusesAtom)
  const restoreStatus = useAtomAccessor($profile.restoreSaves.statusesAtom)
  const packs = useAtomAccessor($profile.packs)
  const packsFetchStatus = useAtomAccessor($profile.fetchPacks.statusesAtom)
  const packsSaveStatus = useAtomAccessor($profile.savePacks.statusesAtom)
  const gamePid = useAtomAccessor($game.pid)
  const launching = useAtomAccessor($dwnld.isActive)
  const prefetchStates = useAtomAccessor($prefetch.states)

  createEffect(() => {
    if (!isOpen()) return
    const server = target()
    if (server) {
      $profile.fetch(ctx, server)
      $profile.fetchPacks(ctx, server)
    }
  })

  const fetching = () => fetchStatus()?.isPending ?? false
  const saving = () => saveStatus()?.isPending ?? false
  const resetting = () => resetStatus()?.isPending ?? false
  const backingUp = () => backupStatus()?.isPending ?? false
  const restoring = () => restoreStatus()?.isPending ?? false
  const opening = () => folderStatus()?.isPending ?? false
  const packsBusy = () => (packsFetchStatus()?.isPending ?? false) || (packsSaveStatus()?.isPending ?? false)
  const prefetching = () => Object.values(prefetchStates()).some((state) => state.running)
  const locked = () => Boolean(gamePid()) || launching() || prefetching()
  const busy = () => saving() || resetting() || backingUp() || restoring()

  const server = () => target() ?? ""
  const update = (patch: Partial<ProfileOptions>) => $profile.updateDraft(ctx, patch)

  const savePacks = (next: {
    resourcePacks?: string[],
    shaderPack?: string | null,
    shaderEnabled?: boolean,
  }) => {
    const current = packs()
    if (!current) return
    $profile.savePacks(ctx, {
      server: server(),
      resourcePacks: next.resourcePacks ?? current.resourcePacks.filter((pack) => pack.enabled).map((pack) => pack.name),
      shaderPack: next.shaderPack !== undefined ? next.shaderPack : current.activeShader,
      shaderEnabled: next.shaderEnabled !== undefined ? next.shaderEnabled : current.shaderEnabled,
    })
  }

  const toggleResourcePack = (item: { name: string, enabled: boolean }) => {
    const current = packs()
    if (!current) return
    const names = current.resourcePacks.filter((pack) => pack.enabled).map((pack) => pack.name)
    if (item.enabled) {
      savePacks({ resourcePacks: names.filter((name) => name !== item.name) })
    } else {
      savePacks({ resourcePacks: [...names, item.name] })
    }
  }

  const setShadersEnabled = (enabled: boolean) => {
    const current = packs()
    if (!current) return
    if (!enabled) {
      savePacks({ shaderEnabled: false })
      return
    }
    const active = current.activeShader && current.shaderPacks.some((pack) => pack.name === current.activeShader)
      ? current.activeShader
      : current.shaderPacks[0]?.name ?? null
    if (!active) return
    savePacks({ shaderPack: active, shaderEnabled: true })
  }

  const presetNames: ProfilePresetName[] = ["performance", "balanced", "quality"]

  const presetOptions = (): ChoiceOption[] => [
    { value: "performance", label: m.profile_preset_performance() },
    { value: "balanced", label: m.profile_preset_balanced() },
    { value: "quality", label: m.profile_preset_quality() },
  ]

  const activePreset = (): string => {
    const current = draft()
    return presetNames.find((name) => {
      const preset = PROFILE_PRESETS[name]
      return current.renderDistance === preset.renderDistance
        && current.simulationDistance === preset.simulationDistance
        && current.maxFps === preset.maxFps
        && current.graphicsMode === preset.graphicsMode
        && current.particles === preset.particles
        && current.renderClouds === preset.renderClouds
        && current.enableVsync === preset.enableVsync
        && current.guiScale === preset.guiScale
    }) ?? ""
  }

  const applyPreset = (name: string) => {
    const preset = PROFILE_PRESETS[name as ProfilePresetName]
    if (!preset) return
    update({ ...preset })
  }

  const graphicsOptions = (): ChoiceOption[] => [
    { value: "fast", label: m.profile_graphics_fast() },
    { value: "fancy", label: m.profile_graphics_fancy() },
    { value: "fabulous", label: m.profile_graphics_fabulous() },
  ]

  const particleOptions = (): ChoiceOption[] => [
    { value: "all", label: m.profile_particles_all() },
    { value: "decreased", label: m.profile_particles_decreased() },
    { value: "minimal", label: m.profile_particles_minimal() },
  ]

  const toggleOptions = (): ChoiceOption[] => [
    { value: "true", label: m.profile_toggle_on() },
    { value: "false", label: m.profile_toggle_off() },
  ]

  const guiOptions = (): ChoiceOption[] => [
    { value: "0", label: m.profile_gui_auto() },
    { value: "1", label: "1" },
    { value: "2", label: "2" },
    { value: "3", label: "3" },
  ]

  return (
    <div class="flex flex-col gap-4 w-full">
      <Show when={server()} fallback={<p class="text-sm text-white/50">{m.profile_no_server()}</p>}>
        {(serverId) => (
          <>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs text-white/50">{m.profile_hint({ server: serverId() })}</p>
              <div class="flex flex-wrap gap-2">
                <Button
                  type="button"
                  class="h-9 px-3 text-xs"
                  disabled={opening()}
                  onClick={() => $profile.openFolder(ctx, serverId())}
                >
                  {m.profile_open_folder()}
                </Button>
              </div>
            </div>

            <Show when={locked()}>
              <p class="text-xs text-amber-400">{m.profile_locked()}</p>
            </Show>

            <Show when={data()} fallback={<p class="text-sm text-white/50">{fetching() ? "…" : m.profile_no_server()}</p>}>
              <div class="flex flex-col gap-5 rounded-xl bg-neutral-800/40 p-4 w-full">
                <div class="flex flex-col gap-1.5 w-full">
                  <ChoiceRow
                    label={m.profile_preset()}
                    value={activePreset()}
                    options={presetOptions()}
                    disabled={locked() || busy()}
                    onChange={applyPreset}
                  />
                  <p class="text-xs text-white/50">{m.profile_preset_hint()}</p>
                </div>
                <SliderRow
                  label={m.profile_render_distance()}
                  value={draft().renderDistance}
                  min={2}
                  max={32}
                  step={1}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ renderDistance: value })}
                />
                <SliderRow
                  label={m.profile_simulation_distance()}
                  value={draft().simulationDistance}
                  min={5}
                  max={32}
                  step={1}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ simulationDistance: value })}
                />
                <SliderRow
                  label={m.profile_max_fps()}
                  value={draft().maxFps}
                  min={30}
                  max={260}
                  step={10}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ maxFps: value })}
                />
                <ChoiceRow
                  label={m.profile_graphics()}
                  value={draft().graphicsMode}
                  options={graphicsOptions()}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ graphicsMode: value })}
                />
                <ChoiceRow
                  label={m.profile_particles()}
                  value={draft().particles}
                  options={particleOptions()}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ particles: value })}
                />
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                  <ChoiceRow
                    label={m.profile_vsync()}
                    value={String(draft().enableVsync)}
                    options={toggleOptions()}
                    disabled={locked() || busy()}
                    onChange={(value) => update({ enableVsync: value === "true" })}
                  />
                  <ChoiceRow
                    label={m.profile_clouds()}
                    value={String(draft().renderClouds)}
                    options={toggleOptions()}
                    disabled={locked() || busy()}
                    onChange={(value) => update({ renderClouds: value === "true" })}
                  />
                </div>
                <ChoiceRow
                  label={m.profile_gui_scale()}
                  value={String(draft().guiScale)}
                  options={guiOptions()}
                  disabled={locked() || busy()}
                  onChange={(value) => update({ guiScale: Number.parseInt(value, 10) || 0 })}
                />
                <div class="flex flex-col gap-1.5 w-full">
                  <ChoiceRow
                    label={m.profile_fps_diagnostics()}
                    value={String(draft().fpsDiagnostics)}
                    options={toggleOptions()}
                    disabled={locked() || busy()}
                    onChange={(value) => update({ fpsDiagnostics: value === "true" })}
                  />
                  <p class="text-xs text-white/50">{m.profile_fps_hint()}</p>
                </div>
                <div class="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="success"
                    class="h-10 px-4"
                    disabled={locked() || busy() || fetching()}
                    onClick={() => $profile.save(ctx, serverId())}
                  >
                    {m.profile_save()}
                  </Button>
                  <Button
                    type="button"
                    class="h-10 px-4"
                    disabled={locked() || busy() || fetching()}
                    onClick={() => $profile.reset(ctx, serverId())}
                  >
                    {m.profile_reset()}
                  </Button>
                </div>
              </div>

              <div class="flex flex-col gap-3 rounded-xl bg-neutral-800/40 p-4 w-full">
                <div class="flex flex-col gap-1">
                  <h3 class="text-white text-lg font-medium">{m.profile_resource_packs()}</h3>
                  <p class="text-xs text-white/50">{m.profile_resource_packs_hint()}</p>
                </div>
                <Show
                  when={(packs()?.resourcePacks.length ?? 0) > 0}
                  fallback={<p class="text-xs text-white/50">{m.profile_no_resource_packs()}</p>}
                >
                  <div class="flex flex-col gap-1.5 w-full">
                    <For each={packs()?.resourcePacks ?? []}>
                      {(pack) => (
                        <div class="flex items-center justify-between gap-3 rounded-lg bg-neutral-800/60 px-3 py-2 text-sm">
                          <div class="flex min-w-0 items-center gap-2">
                            <span class="truncate text-white">{pack.name}</span>
                            <Show when={pack.managed}>
                              <span class="shrink-0 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[11px] font-medium text-green-400">
                                {m.profile_pack_managed()}
                              </span>
                            </Show>
                          </div>
                          <div class="flex shrink-0 items-center gap-3">
                            <span class="text-xs text-white/50">{formatBytes(pack.size)}</span>
                            <Button
                              type="button"
                              size="sm"
                              variant={pack.enabled ? "success" : "default"}
                              class="h-8 px-3"
                              disabled={locked() || busy() || packsBusy() || pack.managed}
                              onClick={() => toggleResourcePack(pack)}
                            >
                              {pack.enabled ? m.profile_toggle_on() : m.profile_toggle_off()}
                            </Button>
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="flex flex-col gap-3 rounded-xl bg-neutral-800/40 p-4 w-full">
                <div class="flex flex-col gap-1">
                  <h3 class="text-white text-lg font-medium">{m.profile_shaders()}</h3>
                  <p class="text-xs text-white/50">{m.profile_shaders_hint()}</p>
                </div>
                <Show
                  when={(packs()?.shaderPacks.length ?? 0) > 0}
                  fallback={<p class="text-xs text-white/50">{m.profile_no_shaders()}</p>}
                >
                  <ChoiceRow
                    label={m.profile_shaders_enabled()}
                    value={String(packs()?.shaderEnabled ?? false)}
                    options={toggleOptions()}
                    disabled={locked() || busy() || packsBusy()}
                    onChange={(value) => setShadersEnabled(value === "true")}
                  />
                  <div class="flex flex-col gap-1.5 w-full">
                    <For each={packs()?.shaderPacks ?? []}>
                      {(shader) => {
                        const active = () => Boolean(packs()?.shaderEnabled) && packs()?.activeShader === shader.name
                        return (
                          <button
                            type="button"
                            aria-pressed={active()}
                            disabled={locked() || busy() || packsBusy()}
                            class="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm duration-150
                              disabled:cursor-not-allowed disabled:opacity-50
                              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
                            classList={{
                              "bg-green-600/20 text-white": active(),
                              "bg-neutral-800/60 text-neutral-200 hover:bg-neutral-700/70": !active(),
                            }}
                            onClick={() => savePacks({ shaderPack: shader.name, shaderEnabled: true })}
                          >
                            <span class="min-w-0 truncate">{shader.name}</span>
                            <span class="flex shrink-0 items-center gap-2 text-xs text-white/50">
                              {formatBytes(shader.size)}
                              <Show when={active()}>
                                <Icon name="sprite:check" class="size-4 text-green-400" />
                              </Show>
                            </span>
                          </button>
                        )
                      }}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="flex flex-col gap-3 w-full">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3 class="text-white text-lg font-medium">{m.profile_saves()}</h3>
                  <Button
                    type="button"
                    class="h-9 px-3 text-xs"
                    disabled={locked() || busy() || (data()?.saves.length ?? 0) === 0}
                    onClick={() => $profile.backupSaves(ctx, serverId())}
                  >
                    {backingUp() ? m.profile_backing_up() : m.profile_backup_saves()}
                  </Button>
                </div>
                <Show
                  when={(data()?.saves.length ?? 0) > 0}
                  fallback={<p class="text-xs text-white/50">{m.profile_no_saves()}</p>}
                >
                  <div class="flex flex-col gap-1.5 w-full">
                    <For each={data()?.saves ?? []}>
                      {(save) => <SaveRow save={save} />}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="flex flex-col gap-3 w-full">
                <h3 class="text-white text-lg font-medium">{m.profile_backups()}</h3>
                <Show
                  when={(data()?.backups.length ?? 0) > 0}
                  fallback={<p class="text-xs text-white/50">{m.profile_no_backups()}</p>}
                >
                  <div class="flex flex-col gap-1.5 w-full">
                    <For each={data()?.backups ?? []}>
                      {(backup) => (
                        <BackupRow
                          backup={backup}
                          disabled={locked() || busy()}
                          busy={restoring()}
                          onRestore={() => $profile.restoreSaves(ctx, { server: serverId(), name: backup.name })}
                        />
                      )}
                    </For>
                  </div>
                  <p class="text-xs text-white/50">{m.profile_restore_hint()}</p>
                </Show>
              </div>
            </Show>
          </>
        )}
      </Show>
    </div>
  )
}
