import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "solid-sonner";
import { m } from "../../paraglide/messages";

/** Payload of `update-available` / `check_update` (see src-tauri/src/update.rs). */
type UpdateInfo = {
  version: string;
  currentVersion: string;
  notes: string;
};

let announcedVersion: string | null = null;
let listening = false;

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

function announce(info: UpdateInfo) {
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
 * Wires the launcher updater into the UI: listens for the startup check and
 * asks once on start (the event may fire before the window is listening).
 * Builds without updater configuration simply get `null` back.
 */
export async function initUpdater() {
  if (listening) return;

  listening = true;

  await listen<UpdateInfo>("update-available", (event) => announce(event.payload)).catch(() => undefined);

  const info = await invoke<UpdateInfo | null>("check_update").catch(() => null);

  if (info) announce(info);
}
