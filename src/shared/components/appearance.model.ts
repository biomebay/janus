import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { BACKGROUND_IMG } from "../const"

export type BackgroundImage = { id: number, url: string }

export const DEFAULT_BACKGROUND: BackgroundImage = { id: 1, url: BACKGROUND_IMG }

/** Launcher appearance, persisted by the Rust side in settings.json. */
export const $appearance = atom(null, "appearance").pipe(
  withAssign((_, name) => ({
    bgImg: atom<BackgroundImage>(DEFAULT_BACKGROUND, `${name}.bgImg`)
  }))
)
