import { reatomAsync, withCache, withDataAtom, withStatusesAtom } from "@reatom/async"
import { atom } from "@reatom/core"
import { withAssign } from "@reatom/primitives"
import { client } from "../lib/client"
import { toast } from "solid-sonner"
import { m } from "../../paraglide/messages"

export type NewsPayload = { id: string, imageUrl: string, title: string }

export const $newsState = atom(null, "newsState").pipe(
  withAssign((_, name) => ({
    inView: atom(false, `${name}.inView`)
  }))
)
export const $news = atom(null, "news").pipe(
  withAssign((_, name) => ({
    fetch: reatomAsync(async (ctx) => {
      const res = await ctx.schedule(() =>
        client("news/list").json<WrapRes<{ data: NewsPayload[], meta: any }>>()
      )

      if ("error" in res) throw new Error(res.error)

      return res.data
    }, `${name}.fetch`).pipe(
      withDataAtom(),
      withCache({ swr: false }),
      withStatusesAtom()
    )
  }))
)
$news.fetch.onReject.onCall((_ctx, e) => {
  toast.error(m.toast_news_error({ error: String(e) }))
})

export const $newsLatest = atom((ctx) => {
  const data = ctx.spy($news.fetch.dataAtom)?.data
  if (!data) return null;
  return data[0]
})