import { Component, Show } from "solid-js"

export const Background: Component<{ imgUrl?: string }> = (props) => {
  return (
    <>
      <div class="absolute z-[-2] w-full h-full overflow-hidden bg-neutral-900">
        <Show when={props.imgUrl}>
          <img
            src={props.imgUrl}
            alt=""
            draggable={false}
            class="pointer-events-none size-full select-none object-cover"
          />
        </Show>
      </div>
      <div class='absolute z-[-1] bg-linear-to-bl from-black/10 via-black/45 to-black/75 h-full w-full' />
    </>
  )
}
