"use client"

import {
  ThresholdChart,
  type ThresholdPoint,
} from "@/components/kit/threshold-chart"
import { withUnit } from "@/lib/format"

/**
 * The dashboard's threshold chart as a client leaf: `format` is a function,
 * and a Server Component can't pass one to a client component.
 */
export function HandshakeChart({
  points,
  now,
  height,
}: {
  points: readonly ThresholdPoint[]
  now: number
  height?: number
}) {
  return (
    <ThresholdChart
      name="Handshake p95"
      points={points}
      limits={{ warn_above: 150, crit_above: 250 }}
      format={(v) => withUnit(v, "ms")}
      now={now}
      height={height}
    />
  )
}
