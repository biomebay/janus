import { listen } from "@tauri-apps/api/event";
import { useCtx } from "@reatom/npm-solid-js";
import { Component, onMount, onCleanup, Show } from "solid-js";
import { Button } from "../ui/button";
import { Icon } from "../ui/icon"
import { formatBytes } from "../lib/format"
import {
  $pack, packCheckingAtom, $packLabel, $packOutdated, $packState, packUpdatingAtom,
  type PackProgressPayload,
} from "./pack.model";
import { useAtomAccessor } from "../lib/utils";

export const PackChip: Component = () => {
  const ctx = useCtx();
  const label = useAtomAccessor($packLabel);
  const outdated = useAtomAccessor($packOutdated);
  const isUpdating = useAtomAccessor(packUpdatingAtom);
  const isChecking = useAtomAccessor(packCheckingAtom);
  const progress = useAtomAccessor($packState.progress);

  onMount(() => {
    let unlisten: (() => void) | undefined;

    async function setupListener() {
      unlisten = await listen('pack-progress', (event) => {
        $packState.progress(ctx, event.payload as PackProgressPayload);
      });
    }

    setupListener();

    onCleanup(() => {
      if (unlisten) unlisten();
    });
  });

  const line = () => {
    const p = progress();

    if (isUpdating() && p) {
      const size = p.total
        ? `${formatBytes(p.received)} / ${formatBytes(p.total)}`
        : formatBytes(p.received);
      const speed = p.bytesPerSecond
        ? ` · ${(p.bytesPerSecond / (1024 ** 2)).toFixed(1)} МБ/с`
        : "";

      return `Обновление: ${size}${speed}`;
    }

    return label();
  };

  return (
    <div class="flex items-center justify-between gap-3 h-12 bg-neutral-900 rounded-xl px-4 w-full">
      <div class="flex items-center gap-2 min-w-0">
        <Show when={isUpdating() || isChecking()}>
          <Icon name="sprite:loader-2" class="w-4 h-4 animate-spin duration-200 text-neutral-300" />
        </Show>
        <p class="text-sm text-neutral-300 truncate">{line()}</p>
      </div>
      <Show when={outdated()}>
        <Button
          variant="success"
          size="sm"
          disabled={isUpdating()}
          onClick={() => $pack.update(ctx)}
        >
          Обновить
        </Button>
      </Show>
    </div>
  )
}
