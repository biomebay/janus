import type { Component } from "solid-js"
import { Icon } from "./icon"

type LocaleFlagProps = {
  locale: string
  class?: string
}

/** Flags live in the shared SVG sprite like every other icon. */
export const LocaleFlag: Component<LocaleFlagProps> = (props) => (
  <span class={`flex shrink-0 overflow-hidden rounded-[2px] ${props.class ?? "h-4 w-6"}`}>
    <Icon
      name={props.locale === "ru" ? "sprite:flag-ru" : "sprite:flag-gb"}
      class="h-full w-full"
    />
  </span>
)
