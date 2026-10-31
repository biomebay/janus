import { Component } from "solid-js"

export const Background: Component<{ imgUrl?: string }> = (props) => {
  return (
    <>
      <div
        style={{ "background-image": `url(${props.imgUrl})` }}
        class="absolute z-[-2] w-full h-full bg-cover bg-center bg-neutral-900"
      />
      <div class='absolute z-[-1] bg-linear-to-bl from-black/20 via-black/70 to-black/80 h-full w-full' />
    </>
  )
}