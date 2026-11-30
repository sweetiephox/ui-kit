"use client"

import { CappedList } from "@/components/kit/capped-list"
import { OperatorName } from "@/components/kit/operator-name"
import { Time } from "@/components/kit/time"
import type { NodeEvent } from "@/lib/demo-data"

/**
 * A record's history: the newest few, then "Show all N changes". A client
 * leaf, because CappedList takes render functions (a Server Component
 * can't pass functions to a client one).
 */
export function NodeHistory({ events }: { events: NodeEvent[] }) {
  return (
    <CappedList
      items={events}
      cap={4}
      noun="changes"
      getKey={(event) => event.id}
      aria-label="Changes to this node"
      className="divide-y surface"
      itemClassName="grid gap-0.5 px-4 py-2.5 text-sm"
      renderItem={(event) => (
        <>
          <span>{event.what}</span>
          <span className="text-xs text-muted-foreground">
            <Time iso={event.at} /> · <OperatorName name={event.by} />
          </span>
        </>
      )}
    />
  )
}
