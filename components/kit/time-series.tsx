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

const HOUR = 3_600_000
const DAY = 86_400_000

/**
 * Time-axis ticks for a range in epoch ms: evenly spaced, on round UTC
 * hours (1, 2, 3, 4, 6, 12 h) for a range up to about two days, else on
 * UTC midnights (1, 2, 7, 14… days), at most `most` of them. Labels are
 * distinct: hourly ticks read "06:00" and the midnight tick reads the day
 * ("10 Oct"); daily ticks read the day. Every hourly step divides 24, so
 * a midnight in the range is always a tick. `most` comes from the chart's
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
    return { ticks: Number.isFinite(from) ? [from] : [], label: (t) => hhmm(iso(t)) }
  const hourly = span <= 2 * DAY + HOUR
  const unit = hourly ? HOUR : DAY
  const steps = hourly ? [1, 2, 3, 4, 6, 12, 24] : [1, 2, 7, 14, 28]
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
  const label = (t: number) =>
    !hourly || t % DAY === 0 ? day(iso(t), now) : hhmm(iso(t))
  return { ticks, label }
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
   * Axis tick from the ISO `at`. Default: `timeTicks` (round hours with the
   * day at midnight up to two days, else days), evenly spaced.
   */
  tickFormat?: (at: string) => string
  /** Tooltip heading from the ISO `at`. Default "YYYY-MM-DD HH:MMZ". */
  labelFormat?: (at: string) => string
}) {
  const box = useRef<HTMLElement>(null)
  const most = useTickBudget(box, 64)
  const times = data.map((point) => Date.parse(point.at))
  const last = Math.max(...times)
  // The newest point stands in for "now": the year shows only when it differs.
  const axis = timeTicks(Math.min(...times), last, last, most)
  const onTick = new Set(axis.ticks)
  // A category axis: the ticks are the points that fall on a round time.
  const ticks = data
    .filter((_, i) => onTick.has(times[i]))
    .map((point) => point.at)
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
          data={data}
          margin={{ left: 4, right: 4, top: 8 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="at"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
            ticks={tickFormat ? undefined : ticks}
            interval={tickFormat ? "preserveStartEnd" : 0}
            tickFormatter={(value: string) =>
              tickFormat ? tickFormat(value) : axis.label(Date.parse(value))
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
