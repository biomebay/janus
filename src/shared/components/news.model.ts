import {
  reatomAsync,
  withCache, withDataAtom, withStatusesAtom
} from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { api } from "../lib/client"
import type { ApiListItem } from "../api/types"
import { toast } from "solid-sonner"
import { m } from "../../paraglide/messages"

export type NewsPayload = ApiListItem<"/news/list", "get", "data">

export const $newsState = atom(null, "newsState").pipe(
  withAssign((_, name) => ({
    inView: atom(false, `${name}.inView`)
  }))
)
export const $news = atom(null, "news").pipe(
  withAssign((_, name) => ({
    fetch: reatomAsync(async (ctx) => {
      const { data, response } = await ctx.schedule(() =>
        api().GET("/news/list", { params: { query: { limit: 32 } } })
      )

      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      return data?.data ?? null
    }, {
      name: `${name}.fetch`,
      onReject: (_ctx, e) => {
        toast.error(m.toast_news_error({ error: String(e) }))
      },
    }).pipe(
      withDataAtom(),
      withCache({ swr: false }),
      withStatusesAtom()
    )
  }))
)

export const $newsLatest = atom((ctx) => {
  const data = ctx.spy($news.fetch.dataAtom)?.data
  if (!data) return null;
  return data[0]
})
