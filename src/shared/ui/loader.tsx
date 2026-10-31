import { Icon } from "./icon";

export const LoaderSpin = () => (
  <div class="flex items-center z-2 justify-center h-full w-full">
    <Icon
      name="sprite:loader-2"
      class="h-16 w-16 text-white/80 animate-spin duration-200"
    />
  </div>
)