import { createEffect, createSignal, Show } from "solid-js";

type PlayerAvatarProps = {
  src?: string | null;
  nickname: string;
  class?: string;
  fallbackClass?: string;
};

/**
 * A player head with a letter fallback. Avatars come from the API redirect
 * (`/avatars/:file` → presigned bucket URL); if the webview blocks or cannot
 * load one, the badge must still look intentional.
 */
export const PlayerAvatar = (props: PlayerAvatarProps) => {
  const [failed, setFailed] = createSignal(false);

  createEffect(() => {
    // A new source deserves a fresh attempt.
    props.src;
    setFailed(false);
  });

  const initial = () => (props.nickname.trim()[0] ?? "?").toUpperCase();

  return (
    <Show
      when={props.src && !failed()}
      fallback={
        <div
          class={`flex shrink-0 items-center justify-center rounded-lg bg-neutral-600 font-semibold uppercase ${props.fallbackClass ?? ""}`}
        >
          {initial()}
        </div>
      }
    >
      <img
        src={props.src ?? ""}
        alt=""
        draggable={false}
        class={props.class}
        onError={() => setFailed(true)}
      />
    </Show>
  );
};
