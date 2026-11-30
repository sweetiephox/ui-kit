import { Suspense } from "react"
import type { Metadata } from "next"

import { withReadTime } from "@/lib/server-api"
import { NodeList } from "@/components/examples/node-list"
import { PageSkeleton } from "@/components/kit/states"
import { serverDemoApi } from "@/lib/demo-server-api"
import { parseNodeParams, pollKey, toNodesQuery } from "@/lib/demo-filters"

export const metadata: Metadata = { title: "Nodes" }

/**
 * Server-first list: page one for the URL's filters is fetched here, so the
 * first paint has rows. A failed first load isn't fatal: the view shows the
 * server's message with Retry and keeps polling.
 */
export default async function DemoNodesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = parseNodeParams(await searchParams)
  const [first] = await Promise.allSettled([
    withReadTime(serverDemoApi.nodes(toNodesQuery(params, null))),
  ])
  return (
    // useSearchState reads the URL, so the view renders inside Suspense.
    <Suspense fallback={<PageSkeleton actions />}>
      <NodeList
        initial={first.status === "fulfilled" ? first.value.data : undefined}
        initialAt={first.status === "fulfilled" ? first.value.at : undefined}
        initialKey={pollKey(params, null)}
        initialError={
          first.status === "rejected"
            ? first.reason instanceof Error
              ? first.reason.message
              : "The request failed."
            : null
        }
      />
    </Suspense>
  )
}
