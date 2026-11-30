import { Suspense } from "react"
import type { Metadata } from "next"

import { PageSkeleton } from "@/components/kit/states"
import { describeError } from "@/lib/api"
import { withReadTime } from "@/lib/server-api"

import { parseItemParams, pollKey, toItemsQuery } from "../../../lib/items-api"
import { serverItemsApi } from "../../../lib/items-server-api"
import { ItemList } from "./item-list"

export const metadata: Metadata = { title: "Items" }

/**
 * Server-first list (kit showcase › patterns/list-page): page one for the
 * URL's filters is fetched here, so the first paint has rows. A failed first
 * load isn't fatal: the view shows ErrorState with Retry and keeps polling.
 */
export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = parseItemParams(await searchParams)
  const [first] = await Promise.allSettled([
    withReadTime(serverItemsApi.items(toItemsQuery(params, null))),
  ])
  return (
    // useSearchState reads the URL, so the view renders inside Suspense.
    <Suspense fallback={<PageSkeleton />}>
      <ItemList
        initial={first.status === "fulfilled" ? first.value.data : undefined}
        initialAt={first.status === "fulfilled" ? first.value.at : undefined}
        initialKey={pollKey(params, null)}
        initialError={
          first.status === "rejected" ? describeError(first.reason) : null
        }
      />
    </Suspense>
  )
}
