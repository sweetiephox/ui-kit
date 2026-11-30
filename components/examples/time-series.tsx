"use client"

import { TimeSeries } from "@/components/kit/time-series"
import { THROUGHPUT } from "@/lib/demo-data"
import { num } from "@/lib/format"

const peak = (key: "eu" | "us") =>
  num(Math.max(...THROUGHPUT.map((p) => p[key])))

export function TimeSeriesExample() {
  return (
    <TimeSeries
      data={THROUGHPUT}
      summary={`Client sessions per hour over the last 48 hours. EU peaks at ${peak("eu")}, US at ${peak("us")}.`}
      series={[
        { key: "eu", label: "EU", color: "var(--chart-value)" },
        { key: "us", label: "US", color: "var(--chart-2)" },
      ]}
    />
  )
}
