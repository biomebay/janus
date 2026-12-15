import type { Component } from "solid-js"
import { Icon, type IconName } from "./icon"

type LocaleFlagProps = {
  locale: "ru" | "en"
  class?: string
}

const LOCALE_FLAGS: Record<LocaleFlagProps["locale"], IconName> = {
  ru: "sprite:flag-ru",
  en: "sprite:flag-en",
}

export const LocaleFlag: Component<LocaleFlagProps> = (props) => (
  <span class={`flex shrink-0 overflow-hidden rounded-full ${props.class ?? "size-6"}`}>
    <Icon name={LOCALE_FLAGS[props.locale]} class="size-full" />
  </span>
)
