"use client"

import { useEffect, useRef, useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { compact, day, hhmm } from "@/lib/format"

const MINUTE = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

/**
 * Time-axis ticks for a range in epoch ms: evenly spaced, on round UTC
 * minutes and hours (1, 2, 5, 10, 15, 30 min; 1, 2, 3, 4, 6, 12 h) for a
 * range up to about two days, else on UTC midnights (1, 2, 7, 14… days), at
 * most `most` of them, placed by time, never by where samples happen to be.
 * Labels are distinct: intraday ticks read "06:00" or "09:15" and the
 * midnight tick reads the day ("10 Oct"); daily ticks read the day. Every
 * intraday step divides 24 h, so a midnight in the range is always a tick.
 * A range too short for any round tick away from its ends gets one at its
 * middle, so an axis is never left without a label. `most` comes from the chart's
 * measured width (`useTickBudget`), so the ticks never collide and Recharts
 * draws all of them (`interval={0}`).
 */
export function timeTicks(
  from: number,
  to: number,
  now?: string | number | null,
  most = 8
): { ticks: number[]; label: (t: number) => string } {
  const iso = (t: number) => new Date(t).toISOString()
  const span = to - from
  if (!Number.isFinite(span) || span <= 0)
    return {
      ticks: Number.isFinite(from) ? [from] : [],
      label: (t) => hhmm(iso(t)),
    }
  const hourly = span <= 2 * DAY + HOUR
  const unit = hourly ? MINUTE : DAY
  const steps = hourly
    ? [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 720, 1440]
    : [1, 2, 7, 14, 28]
  const count =
    steps.find((n) => span / (n * unit) <= most) ??
    Math.ceil(span / (most * DAY))
  const step = count * unit
  // A tick too close to either end would be half cut off by the plot's
  // edge (its label is centred on it): about a third of a tick's room.
  const edge = (0.3 * span) / most
  const ticks: number[] = []
  for (let t = Math.ceil(from / step) * step; t <= to; t += step)
    if (t - from >= edge && to - t >= edge) ticks.push(t)
  if (!ticks.length) ticks.push(from + Math.round(span / 2))
  const label = (t: number) =>
    !hourly || t % DAY === 0 ? day(iso(t), now) : hhmm(iso(t))
  return { ticks, label }
}

/** The key TimeSeries plots `at` under, as epoch ms. */
const TIME = "__time"

/**
 * The samples with their time as a number, sorted by it (a numeric axis
 * draws the line in data order) and without unparseable times.
 */
export function timedPoints<T extends { at: string }>(
  data: readonly T[]
): (T & { [TIME]: number })[] {
  return data
    .map((point) => ({ ...point, [TIME]: Date.parse(point.at) }))
    .filter((point) => Number.isFinite(point[TIME]))
    .sort((a, b) => a[TIME] - b[TIME])
}

/**
 * How many time ticks fit in the box `ref` points at: the budget for
 * `timeTicks`, one tick per `space` px, at least 2. Before the box is
 * measured (the server render) the budget is 6.
 */
export function useTickBudget(
  ref: React.RefObject<HTMLElement | null>,
  space: number
) {
  const [width, setWidth] = useState<number | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return width === null ? 6 : Math.max(2, Math.floor(width / space))
}

/**
 * A time series over hours or days. For per-run history use <BarStrip>.
 *
 * Colour rule: the series that matters is `var(--chart-value)`; context series are
 * greys from the chart scale. More than three series is a table.
 */
export function TimeSeries<T extends { at: string }>({
  data,
  series,
  height = 220,
  stacked = false,
  summary,
  tickFormat,
  labelFormat = (at: string) => at.slice(0, 16).replace("T", " ") + "Z",
}: {
  data: T[]
  series: { key: keyof T & string; label: string; color: string }[]
  height?: number
  stacked?: boolean
  /** Text alternative: range and peaks, read instead of the chart. */
  summary: string
  /**
   * Axis tick label from the tick's ISO time. The ticks themselves are
   * always `timeTicks` (round times, evenly spaced by time); the default
   * label is its own (the time of day, the day at midnight, or the day).
   */
  tickFormat?: (at: string) => string
  /** Tooltip heading from the ISO `at`. Default "YYYY-MM-DD HH:MMZ". */
  labelFormat?: (at: string) => string
}) {
  const box = useRef<HTMLElement>(null)
  const most = useTickBudget(box, 64)
  // A numeric time axis (epoch ms): a sample sits where its time is, so a
  // six-hour gap looks six hours wide, and the ticks fall on round times
  // whether or not a sample does (`timeTicks`).
  const points = timedPoints(data)
  const times = points.map((point) => point[TIME])
  const first = Math.min(...times)
  const last = Math.max(...times)
  // The newest point stands in for "now": the year shows only when it differs.
  const axis = timeTicks(first, last, last, most)
  const iso = (t: number) => new Date(t).toISOString()
  const config = Object.fromEntries(
    series.map((item) => [item.key, { label: item.label, color: item.color }])
  ) satisfies ChartConfig

  return (
    <figure ref={box}>
      <figcaption className="sr-only">{summary}</figcaption>
      <ChartContainer
        aria-hidden
        config={config}
        className="aspect-auto w-full"
        style={{ height }}
      >
        {/* The figcaption is the accessible text and the chart is aria-hidden:
            Recharts' keyboard layer would put a focusable svg inside it. */}
        <AreaChart
          data={points}
          margin={{ left: 4, right: 4, top: 8 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey={TIME}
            type="number"
            scale="time"
            domain={
              Number.isFinite(first) && last > first
                ? [first, last]
                : ["dataMin", "dataMax"]
            }
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
            ticks={axis.ticks}
            interval={0}
            tickFormatter={(value: number) =>
              tickFormat ? tickFormat(iso(value)) : axis.label(value)
            }
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            tickFormatter={(value: number) => compact(value)}
          />
          <ChartTooltip
            cursor
            content={
              <ChartTooltipContent
                indicator="line"
                labelFormatter={(_, payload) => {
                  const at = payload?.[0]?.payload?.at as string | undefined
                  return at ? labelFormat(at) : ""
                }}
              />
            }
          />
          {series.map((item) => (
            <Area
              key={item.key}
              dataKey={item.key as string}
              type="monotone"
              stackId={stacked ? "stack" : undefined}
              stroke={`var(--color-${item.key})`}
              fill={`var(--color-${item.key})`}
              fillOpacity={0.12}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          ))}
          {series.length > 1 ? (
            <ChartLegend content={<ChartLegendContent />} />
          ) : null}
        </AreaChart>
      </ChartContainer>
    </figure>
  )
}
