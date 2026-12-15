import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { convertFileSrc } from "@tauri-apps/api/core"
import { BACKGROUND_IMG } from "../../../const"

export type BackgroundImage = { id: number, url: string, localPath?: string | null }

export const DEFAULT_BACKGROUND: BackgroundImage = { id: 0, url: BACKGROUND_IMG }

export const backgroundSrc = (bg: BackgroundImage) => (
  bg.localPath ? convertFileSrc(bg.localPath) : bg.url
)

export const $appearance = atom(null, "appearance").pipe(
  withAssign((_, name) => ({
    bgImg: atom<BackgroundImage>(DEFAULT_BACKGROUND, `${name}.bgImg`)
  }))
)
