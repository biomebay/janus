import { type Component, type ComponentProps } from "solid-js"
import { Toaster as Sonner } from "solid-sonner"

type ToasterProps = ComponentProps<typeof Sonner>

const Toaster: Component<ToasterProps> = (props) => {
  return (
    <Sonner
      class="toaster group pointer-events-auto"
      toastOptions={{
        // Minecraft-like box: dark rectangle, black border, white title,
        // grey description, no rounding or shadow.
        classes: {
          toast:
            "group toast !rounded-none !border !border-black !bg-[#212121] !text-white !shadow-none !px-2 !py-2 !gap-2",
          title: "!text-white !text-[15px] !leading-5 !font-medium",
          description: "!text-[#a0a0a0] !text-[13px] !leading-4",
          icon: "!m-0",
          error: "!bg-[#2b1414] !border-[#6b1d1d] !text-white",
          success: "!bg-[#15240f] !border-[#2f5a1a] !text-white",
          warning: "!bg-[#2a2410] !border-[#5a4a1a] !text-white",
          info: "!bg-[#212121] !border-black !text-white",
          actionButton: "!bg-[#3a3a3a] !text-white !rounded-none",
          cancelButton: "!bg-[#2a2a2a] !text-white !rounded-none"
        }
      }}

      {...props}
    />
  )
}

export { Toaster }