import type { JSX, ValidComponent } from "solid-js"
import { splitProps } from "solid-js"
import * as ButtonPrimitive from "@kobalte/core/button"
import type { PolymorphicProps } from "@kobalte/core/polymorphic"
import { tv, VariantProps } from "tailwind-variants"
import { cn } from "../lib/cn"

const buttonVariants = tv({
  base: `
    inline-flex items-center active:scale-[1.02] duration-100 justify-center gap-2 whitespace-nowrap rounded-xl text-sm 
    font-medium ring-offset-background focus-visible:outline-none 
    focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none 
    disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0
  `,
  variants: {
    variant: {
      default: "bg-neutral-800 text-neutral-50 hover:bg-neutral-700",
      success: "bg-linear-to-br from-green-600/90 via-green-600/80 to-green-600/80 text-neutral-50 font-semibold hover:brightness-110",
      destructive: "border border-red-500 text-red-500 hover:bg-red-500/10",
      outline: "border border-neutral-800 bg-transparent text-neutral-50 hover:bg-neutral-800",
      secondary: "bg-neutral-800 text-neutral-50 hover:bg-neutral-700",
      ghost: "hover:bg-neutral-800 hover:text-neutral-50",
      link: "text-primary underline-offset-4 hover:underline"
    },
    size: {
      default: "h-10 px-4 py-2",
      sm: "h-9 px-3 text-xs",
      lg: "h-11 px-8",
      icon: "size-10"
    }
  },
  defaultVariants: {
    variant: "default",
    size: "default"
  }
})

type ButtonProps<T extends ValidComponent = "button"> = ButtonPrimitive.ButtonRootProps<T> & VariantProps<typeof buttonVariants> & {
  class?: string | undefined;
  children?: JSX.Element
}

const Button = <T extends ValidComponent = "button">(
  props: PolymorphicProps<T, ButtonProps<T>>
) => {
  const [local, others] = splitProps(props as ButtonProps, ["variant", "size", "class"])
  return (
    <ButtonPrimitive.Root
      class={cn(buttonVariants({ variant: local.variant, size: local.size }), local.class)}
      {...others}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }