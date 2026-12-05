import { createEffect, createSignal, Show } from "solid-js";

type PlayerAvatarProps = {
  src?: string | null;
  nickname: string;
  class?: string;
  fallbackClass?: string;
};

/** Player head with a letter fallback when the API image cannot be loaded. */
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
