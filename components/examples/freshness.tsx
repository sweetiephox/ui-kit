"use client"

import { Freshness } from "@/components/kit/freshness"
import { Stat } from "@/components/kit/stat"
import { usePoll } from "@/hooks/use-poll"
import { num } from "@/lib/format"

// Stands in for `api.fleet()`; a real panel passes its typed API call.
async function fakeFleet() {
  await new Promise((resolve) => setTimeout(resolve, 400))
  return { running: 40 + Math.round(Math.random() * 12) }
}

export function FreshnessExample() {
  const poll = usePoll(fakeFleet, { every: 15_000 })
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <Stat
        label="Nodes serving"
        value={poll.initial ? "—" : num(poll.data?.running)}
        hint="polled every 15s, paused in a hidden tab"
      />
      <Freshness
        updatedAt={poll.updatedAt}
        loading={poll.loading}
        onRefresh={poll.reload}
      />
    </div>
  )
}
