"use client"

import {
  ThresholdChart,
  type ThresholdPoint,
} from "@/components/kit/threshold-chart"
import { percent } from "@/lib/format"

const NOW = "2026-11-21T12:00:00Z"

// 14 daily readings of a share (0–1), with a slowly rising baseline.
const VALUES = [
  0.42, 0.45, 0.4, 0.47, 0.52, 0.5, 0.61, 0.58, 0.83, 0.64, 0.6, 0.93, 0.66,
  0.71,
]
const POINTS: ThresholdPoint[] = VALUES.map((value, i) => ({
  at: `2026-11-${String(8 + i).padStart(2, "0")}T06:00:00Z`,
  value,
  baseline: 0.45 + i * 0.015,
  href: "/patterns/metrics",
  note: i === 11 ? "Backfill run" : undefined,
}))

export function ThresholdChartExample() {
  return (
    <ThresholdChart
      name="Disk usage"
      points={POINTS}
      limits={{ warn_above: 0.75, crit_above: 0.9, warn_below: 0.2 }}
      format={(v) => percent(v, 0)}
      now={NOW}
    />
  )
}
