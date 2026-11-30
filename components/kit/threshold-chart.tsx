"use client"

import { useRef } from "react"
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { timeTicks, useTickBudget } from "@/components/kit/time-series"
import { NBSP, compact, day, fullStamp, num } from "@/lib/format"
import { safeHref } from "@/lib/safe-href"
import {
  BAND_KEYS,
  BAND_LABEL,
  bandLevel,
  bandsPresent,
  chartTop,
  LEVEL_LABEL,
  levelOf,
  niceTicks,
  thresholdSummary,
  zones,
  type BandKey,
  type Level,
  type Thresholds,
} from "@/lib/thresholds"
import { useGuardedPush } from "@/components/kit/leave-guard"

export type ThresholdPoint = {
  /** ISO time of the point. */
  at: string
  value: number | null
  /** The usual value at this point (dashed grey line). */
  baseline?: number | null
  /**
   * The limits this point was judged with, when they change over time:
   * drawn as a short tick per band at the point, so a later edit of the
   * limits never moves an old point. Omit to judge by the chart's `limits`.
   */
  limits?: Thresholds | null
  /** Not judged: faint ticks and a hollow grey dot. Default true. */
  judged?: boolean
  /** Left out of the baseline: a hollow dot. */
  outlier?: boolean
  /** The point is a link (its run, its record). Same-origin paths only
   *  (`safeHref`); anything else leaves the point unlinked. */
  href?: string
  /** One more line for the tooltip and the link's name. */
  note?: string
}

/** Strokes and fills per level, all from the kit's tone tokens. */
const STROKE: Record<Exclude<Level, "ok">, string> = {
  warn: "var(--warn)",
  crit: "var(--destructive)",
}
const ZONE_FILL: Record<Exclude<Level, "ok">, string> = {
  warn: "var(--warn-bg)",
  crit: "var(--danger-bg)",
}

const config = {
  value: { label: "Value", color: "var(--chart-value)" },
  baseline: { label: "Baseline", color: "var(--muted-foreground)" },
} satisfies ChartConfig

type Row = {
  t: number
  value: number | null
  baseline: number | null
  level: Level | null
  judged: boolean
  point: ThresholdPoint
} & Record<BandKey, number | null>

const hm = (iso: string) => iso.slice(11, 16)

function PointTooltip({
  active,
  payload,
  fmt,
  now,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: Row }>
  fmt: (v: number) => string
  now?: string | number | null
}) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  const limits = BAND_KEYS.filter((b) => row[b] !== null)
  return (
    <div className="grid max-w-72 min-w-44 gap-1 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md">
      <div className="font-medium" title={fullStamp(row.point.at)}>
        {day(row.point.at, now)} {hm(row.point.at)}
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 tabular-nums">
        <span className="text-muted-foreground">Value</span>
        <span className="text-right">
          {row.value === null ? "—" : fmt(row.value)}
        </span>
        {row.baseline !== null ? (
          <>
            <span className="text-muted-foreground">Baseline</span>
            <span className="text-right">{fmt(row.baseline)}</span>
          </>
        ) : null}
        <span className="text-muted-foreground">Level</span>
        <span className="text-right">
          {!row.judged
            ? "Not judged"
            : row.level
              ? LEVEL_LABEL[row.level]
              : "—"}
        </span>
      </div>
      {limits.length ? (
        <div className="grid grid-cols-[auto_1fr] gap-x-3 border-t pt-1 tabular-nums">
          {limits.map((b) => (
            <span key={b} className="contents">
              <span>{BAND_LABEL[b]}</span>
              <span className="text-right">{fmt(row[b] as number)}</span>
            </span>
          ))}
        </div>
      ) : null}
      {row.point.note ? (
        <div className="text-muted-foreground">{row.point.note}</div>
      ) : null}
    </div>
  )
}

/**
 * A value over time against warning / critical limits (one metric per
 * chart). The value is the accent line (2px); an optional baseline is
 * dashed grey; the current `limits` are long-dashed reference lines over
 * shaded zones; per-point `limits` are short ticks at each point. Points
 * over a limit are filled in their level's tone.
 *
 * Points with `href` are real links: one Tab stop for the whole chart (the
 * newest point), ←/→ and Home/End move between points, Enter opens,
 * ⌘-click opens a new tab, a 24px hit circle around each dot. The chart's
 * text equivalent is the figcaption (`name` + the computed summary).
 *
 * Several charts on one page share the time axis through `domain`.
 */
export function ThresholdChart({
  name,
  points,
  limits,
  domain,
  format = (v: number) => (Math.abs(v) >= 10_000 ? compact(v) : num(v)),
  now,
  height = 144,
  shade = true,
  className,
}: {
  /** The metric's name, for the summary and the point links. */
  name: string
  /** Oldest first. */
  points: readonly ThresholdPoint[]
  /** Current limits: reference lines and shaded zones. */
  limits?: Thresholds | null
  /** [from, to] in ms; default the points' own span. */
  domain?: [number, number]
  format?: (v: number) => string
  /** The page's clock, for "today" / "yesterday" labels. Never Date.now() in render. */
  now?: string | number | null
  height?: number
  /** Shade the zones beyond the current limits. */
  shade?: boolean
  className?: string
}) {
  const push = useGuardedPush()
  const figure = useRef<HTMLElement>(null)
  // Ticks at 10px: about 48px each ("10 Oct", "06:00" and a gap).
  const most = useTickBudget(figure, 48)

  const rows: Row[] = points.map((point) => {
    const own = point.limits ?? null
    const judged = point.judged !== false
    const row = {
      t: Date.parse(point.at),
      value: point.value,
      baseline: point.baseline ?? null,
      level: judged ? levelOf(point.value, own ?? limits) : null,
      judged,
      point,
    } as Row
    for (const band of BAND_KEYS) {
      const v = own?.[band]
      row[band] = typeof v === "number" && Number.isFinite(v) ? v : null
    }
    return row
  })
  const ownBands = bandsPresent(points.map((p) => p.limits))
  const sets = [limits, ...points.map((p) => p.limits)]
  const values = rows.flatMap((r) => [r.value, r.baseline])
  const ticks = niceTicks(chartTop(values, sets))
  const top = ticks[ticks.length - 1]
  let low = 0
  for (const v of values) if (typeof v === "number" && v < low) low = v
  const bottom = low < 0 ? low * 1.08 : 0
  const summary = thresholdSummary(
    name,
    rows.map((r) => r.value),
    rows.map((r) => r.level),
    format
  )

  const withBaseline = rows.filter((r) => r.baseline !== null)
  /** One known baseline is a reference line (Recharts draws a lone dot for a one-point line). */
  const single = withBaseline.length === 1

  // One Tab stop per chart: the points are a roving group; the stop moves
  // in the DOM, not in state (a re-render redraws Recharts' dot layer and
  // would drop the focus).
  const valued = rows.flatMap((r, i) => (r.value !== null ? [i] : []))
  const active = valued.at(-1)
  const move = (from: number, key: string) => {
    const at = valued.indexOf(from)
    const next =
      key === "ArrowLeft" || key === "ArrowDown"
        ? valued[Math.max(0, at - 1)]
        : key === "ArrowRight" || key === "ArrowUp"
          ? valued[Math.min(valued.length - 1, at + 1)]
          : key === "Home"
            ? valued[0]
            : key === "End"
              ? valued.at(-1)
              : undefined
    if (next === undefined) return false
    const marks = figure.current?.querySelectorAll<SVGElement>("[data-point]")
    let target: SVGElement | null = null
    for (const el of marks ?? []) {
      const here = Number(el.dataset.point) === next
      el.setAttribute("tabindex", here ? "0" : "-1")
      if (here) target = el
    }
    target?.focus()
    return true
  }

  // Dot renderers, not components: Recharts calls them per point.
  const tick = (band: BandKey) =>
    function bandTick(props: unknown) {
      const { cx, cy, payload, index } = props as {
        cx?: number
        cy?: number
        payload?: Row
        index?: number
      }
      if (
        typeof cx !== "number" ||
        typeof cy !== "number" ||
        !payload ||
        payload[band] === null
      )
        return <g key={`${band}-e-${index}`} />
      return (
        <line
          key={`${band}-${index}`}
          x1={cx - 4}
          x2={cx + 4}
          y1={cy}
          y2={cy}
          stroke={STROKE[bandLevel(band)]}
          strokeWidth={band.startsWith("crit") ? 2 : 1.5}
          strokeOpacity={payload.judged ? 0.95 : 0.4}
          strokeLinecap="round"
          pointerEvents="none"
        />
      )
    }

  const dot = (props: unknown) => {
    const { cx, cy, payload, index } = props as {
      cx?: number
      cy?: number
      payload?: Row
      index?: number
    }
    if (
      typeof cx !== "number" ||
      typeof cy !== "number" ||
      !payload ||
      payload.value === null ||
      index === undefined
    )
      return <g key={`e-${index}`} />
    const { point, judged, level } = payload
    // Data-supplied: an off-site or malformed href leaves the point a plain mark.
    const target = safeHref(point.href)
    const flagged = judged && (level === "warn" || level === "crit")
    const fill = flagged ? STROKE[level] : undefined
    const stroke = judged
      ? (fill ?? "var(--color-value)")
      : "var(--muted-foreground)"
    const label = `${target ? "Open " : ""}${name} ${day(point.at, now)} ${hm(point.at)}: ${format(payload.value)}, ${
      judged ? (level ? LEVEL_LABEL[level] : "") : "not judged"
    }${point.note ? `; ${point.note}` : ""}`
    const mark = (
      <>
        <title>{label}</title>
        <circle cx={cx} cy={cy} r={12} fill="transparent" />
        <circle
          cx={cx}
          cy={cy}
          r={7}
          fill="none"
          stroke="var(--ring)"
          strokeWidth={2}
          className="opacity-0 group-focus-visible/dot:opacity-100"
        />
        <circle
          cx={cx}
          cy={cy}
          r={fill ? 4 : judged ? 2.5 : 3}
          fill={
            point.outlier || !judged
              ? "var(--background)"
              : (fill ?? "var(--color-value)")
          }
          stroke={stroke}
          strokeWidth={1.5}
        />
      </>
    )
    const keys = (event: React.KeyboardEvent) => {
      if (move(index, event.key)) event.preventDefault()
    }
    if (!target)
      return (
        <g
          key={point.at}
          role="img"
          aria-label={label}
          data-point={index}
          tabIndex={index === active ? 0 : -1}
          onKeyDown={keys}
          className="group/dot outline-none"
        >
          {mark}
        </g>
      )
    // A graphic mark that is a real link (DESIGN.md §2, graphic links): Tab
    // reaches it, Enter opens it, ⌘/middle-click opens a new tab.
    return (
      <a
        key={point.at}
        // eslint-disable-next-line no-restricted-syntax -- an SVG point mark is a graphic link, not clickable text; next/link and Button can't render inside <svg>
        href={target}
        aria-label={label}
        data-point={index}
        tabIndex={index === active ? 0 : -1}
        onKeyDown={keys}
        className="group/dot cursor-pointer outline-none"
        onClick={(event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          )
            return
          event.preventDefault()
          push(target)
        }}
      >
        {mark}
      </a>
    )
  }

  if (!valued.length)
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        No values in this period.
      </p>
    )

  const xDomain = domain ?? [rows[0].t, rows[rows.length - 1].t]
  // Distinct, evenly spaced time ticks (the time of day under ~2 days).
  const axis = timeTicks(xDomain[0], xDomain[1], now, most)
  return (
    <figure ref={figure} data-slot="threshold-chart" className={className}>
      <figcaption className="sr-only">
        {summary}
        {valued.length > 1 ? " Arrow keys move between the points." : ""}
      </figcaption>
      <ChartContainer
        config={config}
        className="aspect-auto w-full"
        style={{ height }}
      >
        {/* No accessibility layer (the summary is the figcaption); the only
            things a keyboard or screen reader meets are the point marks. */}
        <ComposedChart
          data={rows}
          margin={{ left: 0, right: 6, top: 10, bottom: 0 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} strokeOpacity={0.5} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={xDomain}
            tickLine={false}
            axisLine={false}
            tickMargin={6}
            minTickGap={16}
            fontSize={10}
            ticks={axis.ticks}
            interval={0}
            tickFormatter={axis.label}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            fontSize={10}
            domain={[bottom, top]}
            ticks={bottom < 0 ? undefined : ticks}
            interval={0}
            allowDataOverflow
            // A no-break space: Recharts wraps a tick at spaces, which
            // split "300 ms" into "300" over "ms".
            tickFormatter={(v: number) => format(v).replace(/ /g, NBSP)}
          />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={<PointTooltip fmt={format} now={now} />}
            isAnimationActive={false}
          />
          {shade
            ? zones(limits, top, bottom).map((zone) => (
                <ReferenceArea
                  key={`zone-${zone.from}-${zone.to}`}
                  y1={zone.from}
                  y2={zone.to}
                  fill={ZONE_FILL[zone.level]}
                  fillOpacity={1}
                  stroke="none"
                  ifOverflow="hidden"
                />
              ))
            : null}
          {limits
            ? BAND_KEYS.map((band) => {
                const y = limits[band]
                if (typeof y !== "number" || !Number.isFinite(y)) return null
                return (
                  <ReferenceLine
                    key={`limit-${band}`}
                    y={y}
                    stroke={STROKE[bandLevel(band)]}
                    strokeWidth={1}
                    strokeDasharray="8 4"
                    strokeOpacity={0.75}
                    ifOverflow="hidden"
                  />
                )
              })
            : null}
          {withBaseline.length ? (
            single ? (
              <ReferenceLine
                y={withBaseline[0].baseline ?? 0}
                stroke="var(--color-baseline)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                strokeOpacity={0.9}
                ifOverflow="hidden"
              />
            ) : (
              <Line
                dataKey="baseline"
                type="linear"
                stroke="var(--color-baseline)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
            )
          ) : null}
          {/* Per-point limits: a Line with no stroke, only its tick dots. */}
          {ownBands.map((band) => (
            <Line
              key={band}
              dataKey={band}
              stroke="none"
              dot={tick(band)}
              activeDot={false}
              isAnimationActive={false}
              legendType="none"
            />
          ))}
          <Line
            dataKey="value"
            type="linear"
            stroke="var(--color-value)"
            strokeWidth={2}
            dot={dot}
            // The hover dot must not swallow the point link's click.
            activeDot={{ r: 5, pointerEvents: "none" }}
            connectNulls
            isAnimationActive={false}
          />
          {rows.length === 1 ? (
            <ReferenceLine x={rows[0].t} stroke="var(--border)" />
          ) : null}
        </ComposedChart>
      </ChartContainer>
    </figure>
  )
}
