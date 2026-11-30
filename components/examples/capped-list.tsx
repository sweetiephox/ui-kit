"use client"

import { CappedList, FadeScroll } from "@/components/kit/capped-list"

const ALERTS = [
  "ams-edge-04 down: 3 probes failed",
  "fra-relay-02 degraded: handshake 310\u00a0ms",
  "nyc-exit-01 certificate expires in 4 days",
  "sgp-edge-07 down: no answer",
  "lon-edge-03 degraded: handshake 280\u00a0ms",
  "waw-exit-02 certificate expires in 6 days",
  "iad-edge-05 down: agent stopped",
  "bom-relay-01 degraded: packet loss",
]

const PEERS = Array.from(
  { length: 24 },
  (_, i) => `peer-${String(i + 1).padStart(3, "0")}`
)

/**
 * Two bounded lists. On a page: the first few rows, then "Show all N".
 * Inside a fixed frame (an aside, a popover): a FadeScroll with a max height.
 */
export function CappedListExample() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <CappedList
        id="open-alerts"
        aria-label="Open alerts"
        items={ALERTS}
        cap={4}
        noun="alerts"
        getKey={(alert) => alert}
        className="divide-y surface"
        itemClassName="px-4 py-2.5 text-sm"
        renderItem={(alert) => alert}
      />
      <FadeScroll label="Connected peers" className="max-h-48 surface">
        <ul className="divide-y">
          {PEERS.map((peer) => (
            <li key={peer} className="px-4 py-2 font-mono text-xs">
              {peer}
            </li>
          ))}
        </ul>
      </FadeScroll>
    </div>
  )
}
