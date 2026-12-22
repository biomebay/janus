import {
  reatomAsync,
  withStatusesAtom
} from "@reatom/async"
import { action, atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { invoke } from "@tauri-apps/api/core"
import { toast } from "solid-sonner"
import { m } from "../../../../paraglide/messages"

export type ProfileOptions = {
  renderDistance: number,
  simulationDistance: number,
  maxFps: number,
  graphicsMode: "fast" | "fancy" | "fabulous" | string,
  particles: "all" | "decreased" | "minimal" | string,
  renderClouds: boolean,
  enableVsync: boolean,
  guiScale: number,
  fpsDiagnostics: boolean,
}

export type ProfilePresetName = "performance" | "balanced" | "quality"
export type ProfilePreset = Omit<ProfileOptions, "fpsDiagnostics">

export type SaveInfo = {
  name: string,
  size: number,
  modifiedAt: number,
}

export type SaveBackup = {
  name: string,
  createdAt: number,
  size: number,
  saves: number,
}

export type ServerProfile = {
  server: string,
  options: ProfileOptions,
  optionsExists: boolean,
  saves: SaveInfo[],
  backups: SaveBackup[],
}

export type PackItem = {
  name: string,
  size: number,
  isDir: boolean,
  enabled: boolean,
  managed: boolean,
}

export type PacksState = {
  resourcePacks: PackItem[],
  shaderPacks: PackItem[],
  shaderEnabled: boolean,
  activeShader: string | null,
}

export const DEFAULT_PROFILE_OPTIONS: ProfileOptions = {
  renderDistance: 12,
  simulationDistance: 12,
  maxFps: 120,
  graphicsMode: "fancy",
  particles: "all",
  renderClouds: true,
  enableVsync: true,
  guiScale: 0,
  fpsDiagnostics: false,
}

/** Presets fill the option fields; FPS diagnostics stays a separate toggle. */
export const PROFILE_PRESETS: Record<ProfilePresetName, ProfilePreset> = {
  performance: {
    renderDistance: 8,
    simulationDistance: 5,
    maxFps: 120,
    graphicsMode: "fast",
    particles: "minimal",
    renderClouds: false,
    enableVsync: false,
    guiScale: 0,
  },
  balanced: {
    renderDistance: 12,
    simulationDistance: 12,
    maxFps: 120,
    graphicsMode: "fancy",
    particles: "all",
    renderClouds: true,
    enableVsync: true,
    guiScale: 0,
  },
  quality: {
    renderDistance: 16,
    simulationDistance: 16,
    maxFps: 240,
    graphicsMode: "fabulous",
    particles: "all",
    renderClouds: true,
    enableVsync: true,
    guiScale: 0,
  },
}

type RestoreArg = { server: string, name: string }

const fail = (error: unknown) => {
  toast.error(m.profile_error({ error: String(error) }))
}

const dataAtom = atom<ServerProfile | null>(null, "profile.data")
const draftAtom = atom<ProfileOptions>({ ...DEFAULT_PROFILE_OPTIONS }, "profile.draft")
const packsAtom = atom<PacksState | null>(null, "profile.packs")

const applyProfile = (ctx: Parameters<typeof dataAtom>[0], data: ServerProfile) => {
  dataAtom(ctx, data)
  draftAtom(ctx, { ...DEFAULT_PROFILE_OPTIONS, ...data.options })
}

export const $profile = atom(null, "profile").pipe(
  withAssign((_, name) => ({
    data: dataAtom,
    draft: draftAtom,
    packs: packsAtom,
    updateDraft: action((ctx, patch: Partial<ProfileOptions>) => {
      draftAtom(ctx, { ...ctx.get(draftAtom), ...patch })
    }, `${name}.updateDraft`),
    fetch: reatomAsync(async (ctx, server: string) => {
      const data = await ctx.schedule(() => invoke<ServerProfile>("profile_get", { server }))
      applyProfile(ctx, data)
      return data
    }, {
      name: `${name}.fetch`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(withStatusesAtom()),
    save: reatomAsync(async (ctx, server: string) => {
      const options = ctx.get(draftAtom)
      const data = await ctx.schedule(() => invoke<ServerProfile>("profile_save", { server, options }))
      applyProfile(ctx, data)

      toast.success(m.profile_saved())
      return data
    }, {
      name: `${name}.save`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(
      withStatusesAtom()
    ),
    reset: reatomAsync(async (ctx, server: string) => {
      const data = await ctx.schedule(() => invoke<ServerProfile>("profile_reset", { server }))
      applyProfile(ctx, data)

      toast.success(m.profile_reset_done())
      return data
    }, {
      name: `${name}.reset`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(
      withStatusesAtom()
    ),
    openFolder: reatomAsync(async (ctx, server: string) => {
      await ctx.schedule(() => invoke("profile_open_folder", { server }))
    }, {
      name: `${name}.openFolder`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(
      withStatusesAtom()
    ),
    backupSaves: reatomAsync(async (ctx, server: string) => {
      const data = await ctx.schedule(() => invoke<ServerProfile>("profile_backup_saves", { server }))
      applyProfile(ctx, data)

      toast.success(m.profile_backup_done())
      return data
    }, {
      name: `${name}.backupSaves`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(
      withStatusesAtom()
    ),
    restoreSaves: reatomAsync(async (ctx, arg: RestoreArg) => {
      const data = await ctx.schedule(() =>
        invoke<ServerProfile>("profile_restore_saves", { server: arg.server, name: arg.name })
      )
      applyProfile(ctx, data)

      toast.success(m.profile_restore_done())
      return data
    }, {
      name: `${name}.restoreSaves`,
      onReject: (_ctx, error) => fail(error),
    }).pipe(
      withStatusesAtom()
    ),
    fetchPacks: reatomAsync(async (ctx, server: string) => {
      const data = await ctx.schedule(() => invoke<PacksState>("packs_get", { server }))
      packsAtom(ctx, data)
      return data
    }, {
      name: `${name}.fetchPacks`,
      onReject: (_ctx, error) => toast.error(m.profile_packs_error({ error: String(error) })),
    }).pipe(
      withStatusesAtom()
    ),
    savePacks: reatomAsync(async (ctx, arg: {
      server: string,
      resourcePacks: string[],
      shaderPack: string | null,
      shaderEnabled: boolean,
    }) => {
      const data = await ctx.schedule(() => invoke<PacksState>("packs_set", arg))
      packsAtom(ctx, data)

      toast.success(m.profile_packs_saved())
      return data
    }, {
      name: `${name}.savePacks`,
      onReject: (_ctx, error) => toast.error(m.profile_packs_error({ error: String(error) })),
    }).pipe(
      withStatusesAtom()
    ),
  }))
)
