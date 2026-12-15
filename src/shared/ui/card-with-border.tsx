import type { JSX } from "solid-js";
import { cn } from "../lib/cn";

type CardWithBorderProps = {
  children: JSX.Element;
  class?: string;
  contentClass?: string;
};

export const CardWithBorder = (props: CardWithBorderProps) => (
  <div class={cn("relative overflow-hidden rounded-xl bg-neutral-900 p-px", props.class)}>
    <div class="absolute inset-0 z-1 bg-linear-to-br from-transparent via-neutral-800/40 to-neutral-800/80" />
    <div class={cn("relative z-2 size-full rounded-[inherit] bg-neutral-900", props.contentClass)}>
      {props.children}
    </div>
  </div>
);
