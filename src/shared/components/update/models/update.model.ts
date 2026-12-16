import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { reatomAsync, withStatusesAtom } from "@reatom/async";
import { action, atom, type Ctx } from "@reatom/core";
import { withAssign } from "@reatom/primitives";
import { toast } from "solid-sonner";
import { m } from "../../../../paraglide/messages";

/** Payload of `update-available` / `check_update` (see src-tauri/src/update.rs). */
export type UpdateInfo = {
  version: string;
  currentVersion: string;
  notes: string;
};

export type UpdatePhase = "idle" | "checking" | "available" | "downloading" | "ready" | "error";

export type UpdateProgress = {
  downloaded: number;
  total: number | null;
};

const AUTO_CHECK_KEY = "updates-auto-check";

const infoAtom = atom<UpdateInfo | null>(null, "updates.info");
const phaseAtom = atom<UpdatePhase>("idle", "updates.phase");
const progressAtom = atom(0, "updates.progress");
const errorAtom = atom<string | null>(null, "updates.error");
const autoCheckAtom = atom(localStorage.getItem(AUTO_CHECK_KEY) !== "0", "updates.autoCheck");

let announcedVersion: string | null = null;
let listening = false;

/** Panel state for the settings updater section (check, download, restart). */
export const $updates = atom(null, "updates").pipe(
  withAssign((_, name) => ({
    info: infoAtom,
    phase: phaseAtom,
    progress: progressAtom,
    error: errorAtom,
    autoCheck: autoCheckAtom,
    setAutoCheck: action((ctx, enabled: boolean) => {
      autoCheckAtom(ctx, enabled);
      localStorage.setItem(AUTO_CHECK_KEY, enabled ? "1" : "0");
    }, `${name}.setAutoCheck`),
    check: reatomAsync(async (ctx) => {
      phaseAtom(ctx, "checking");
      errorAtom(ctx, null);

      const info = await ctx.schedule(() => invoke<UpdateInfo | null>("check_update"));

      if (info) {
        infoAtom(ctx, info);
        progressAtom(ctx, 0);
        phaseAtom(ctx, "available");
      } else {
        infoAtom(ctx, null);
        phaseAtom(ctx, "idle");
      }

      return info;
    }, {
      name: `${name}.check`,
      onReject: (ctx, error) => {
        errorAtom(ctx, String(error));
        phaseAtom(ctx, "error");
      },
    }).pipe(withStatusesAtom()),
    download: reatomAsync(async (ctx) => {
      const info = ctx.get(infoAtom);
      if (!info) return null;

      phaseAtom(ctx, "downloading");
      progressAtom(ctx, 0);
      errorAtom(ctx, null);

      const version = await ctx.schedule(() => invoke<string>("install_update"));

      progressAtom(ctx, 100);
      phaseAtom(ctx, "ready");
      return version;
    }, {
      name: `${name}.download`,
      onReject: (ctx, error) => {
        errorAtom(ctx, String(error));
        phaseAtom(ctx, "error");
      },
    }).pipe(withStatusesAtom()),
    restart: reatomAsync(async (ctx) => {
      await ctx.schedule(() => invoke("restart_launcher"));
    }, { name: `${name}.restart` }).pipe(withStatusesAtom()),
  }))
);

async function install(version: string) {
  const toastId = toast.loading(m.update_installing());

  try {
    await invoke<string>("install_update");

    toast.success(m.update_installed({ version }), {
      id: toastId,
      duration: Infinity,
      action: {
        label: m.update_restart(),
        onClick: () => invoke("restart_launcher").catch(() => undefined),
      },
    });
  } catch (error) {
    toast.error(m.update_failed({ error: String(error) }), { id: toastId });
  }
}

function announce(ctx: Ctx, info: UpdateInfo) {
  infoAtom(ctx, info);
  progressAtom(ctx, 0);
  phaseAtom(ctx, "available");

  // The startup check emits and the explicit check below may both answer for
  // the same version; the player must see one toast, not two.
  if (announcedVersion === info.version) return;

  announcedVersion = info.version;

  toast.info(m.update_available({ version: info.version }), {
    duration: Infinity,
    action: {
      label: m.update_now(),
      onClick: () => void install(info.version),
    },
  });
}

/**
 * Listens for the startup update check and asks once on start, since the event
 * may fire before the window is listening. Builds without updater config get
 * `null`.
 */
export async function initUpdater(ctx: Ctx) {
  if (listening) return;

  listening = true;

  await listen<UpdateInfo>("update-available", (event) => announce(ctx, event.payload)).catch(() => undefined);
  await listen<UpdateProgress>("update-progress", (event) => {
    const { downloaded, total } = event.payload;
    const percent = total && total > 0 ? Math.min(99, Math.floor((downloaded / total) * 100)) : 0;
    progressAtom(ctx, percent);
  }).catch(() => undefined);

  if (localStorage.getItem(AUTO_CHECK_KEY) === "0") return;

  phaseAtom(ctx, "checking");

  const info = await invoke<UpdateInfo | null>("check_update").catch(() => null);

  if (info) {
    announce(ctx, info);
    return;
  }

  phaseAtom(ctx, "idle");
}
