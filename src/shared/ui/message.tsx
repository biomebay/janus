import { Component, JSX, splitProps } from "solid-js";
import { tv, VariantProps } from "tailwind-variants";

const msgVariants = tv({
  base: ``,
  variants: {
    variant: {
      idle: "text-neutral-400",
      success: "text-green-600",
      error: "text-red-600"
    }
  },
  defaultVariants: {
    variant: "idle"
  }
})

type MessageProps = {
  title: string;
} & VariantProps<typeof msgVariants> & JSX.HTMLAttributes<HTMLSpanElement>;

export const Message: Component<MessageProps> = (props) => {
  const [local, rest] = splitProps(props, ["title", "variant", "class"]);

  return (
    <span
      {...rest}
      class={msgVariants({ variant: local.variant, class: local.class })}
    >
      {local.title}
    </span>
  );
}
