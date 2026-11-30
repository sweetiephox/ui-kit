"use client"

import { useRef, useState } from "react"

import { num } from "@/lib/format"
import {
  clock,
  dayLabel,
  heatStep,
  moveCell,
  weekdayLabel,
  type WeekDay,
} from "@/lib/schedule"
import { cn } from "@/lib/utils"

/** Neutral heat steps: the rhythm in greys; amber is only the selection. */
const HEAT = [
  "bg-transparent",
  // Step 1 must read apart from an empty cell (bg-muted/40) in light too.
  "bg-foreground/[0.11]",
  "bg-foreground/[0.2]",
  "bg-foreground/[0.32]",
  "bg-foreground/[0.46]",
  "bg-foreground/[0.64]",
]

/** What a cell counts: fires, or the fires' weight (what they start). */
export type HeatMetric = "fires" | "weight"

const HOURS = Array.from({ length: 24 }, (_, h) => h)

const valueOf = (
  h: { fires: number; weight: number } | undefined,
  metric: HeatMetric
) => (h ? (metric === "weight" ? h.weight : h.fires) : 0)

/**
 * The week at a glance: days × 24 UTC hours (from `weekOf`), each cell
 * shaded by its count on a square-root scale. The cells are one tab stop:
 * arrows move, Home/End jump to the row's ends, Enter or click picks that
 * day and hour (click again to drop the hour). Each day's label is a button
 * that picks the whole day. The selected day has an amber marker and a bold
 * label, the selected hour an amber ring; the hovered cell's numbers show in
 * the line under the grid.
 *
 *   <WeekGrid days={weekOf(items, "2026-11-16")} unit="runs" now={NOW}
 *     selectedDay={day} selectedHour={hour} onPick={(d, h) => …} />
 */
export function WeekGrid({
  days,
  metric = "fires",
  unit,
  selectedDay,
  selectedHour,
  now,
  onPick,
  className,
}: {
  days: readonly WeekDay[]
  metric?: HeatMetric
  /** Plural noun for what is counted: "runs", "fires". */
  unit: string
  selectedDay: string
  selectedHour: number | null
  /** ISO; marks today and the current hour. Pass a fixed value during SSR. */
  now?: string
  onPick: (day: string, hour: number | null) => void
  className?: string
}) {
  let max = 0
  for (const day of days)
    for (const h of day.hours) max = Math.max(max, valueOf(h, metric))

  const selRow = Math.max(
    0,
    days.findIndex((d) => d.date === selectedDay)
  )
  const [focus, setFocus] = useState({ row: selRow, col: selectedHour ?? 0 })
  const [peek, setPeek] = useState<{ row: number; col: number } | null>(null)
  const cells = useRef<Map<string, HTMLButtonElement>>(new Map())

  const nowDay = now?.slice(0, 10)
  const nowHour = now ? Number(now.slice(11, 13)) : -1

  function onKey(event: React.KeyboardEvent, row: number, col: number) {
    const next = moveCell({ row, col }, event.key, days.length, 24)
    if (next.row === row && next.col === col) return
    event.preventDefault()
    setFocus(next)
    cells.current.get(`${next.row}:${next.col}`)?.focus()
  }

  const total = (day: WeekDay) => (metric === "weight" ? day.weight : day.fires)
  const first = days[0]?.date

  return (
    // Cells shrink to fit a tablet; below that the grid scrolls in its own
    // frame (phones get the DayPicker instead).
    <div className={cn("min-w-0 overflow-x-auto", className)}>
      <div
        role="grid"
        aria-label={`Week of ${first ? dayLabel(first) : ""}: ${unit} per UTC hour`}
        aria-rowcount={days.length + 1}
        onMouseLeave={() => setPeek(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setPeek(null)
        }}
        className="grid min-w-[34rem] grid-cols-[4.75rem_repeat(24,minmax(0,1fr))_3.5rem] gap-y-0.5 text-xs"
      >
        <div
          role="row"
          className="col-span-full grid grid-cols-subgrid items-center gap-x-px"
        >
          <span role="columnheader">
            <span className="sr-only">Day</span>
          </span>
          {HOURS.map((h) => (
            <span
              key={h}
              role="columnheader"
              aria-label={`${clock(h * 60)} UTC`}
              className="relative flex h-5 items-center justify-center text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
            >
              <span
                aria-hidden
                className={cn(
                  h % 3 !== 0 && "invisible",
                  h % 6 !== 0 && "max-lg:invisible",
                  selectedHour === h && "font-medium text-foreground"
                )}
              >
                {clock(h * 60)}
              </span>
              {selectedHour === h ? (
                <span
                  aria-hidden
                  className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-primary"
                />
              ) : null}
            </span>
          ))}
          <span
            role="columnheader"
            className="flex h-5 items-center justify-end pr-1.5 text-xs leading-4 text-muted-foreground"
          >
            Total
          </span>
        </div>

        {days.map((day, row) => {
          const selected = day.date === selectedDay
          const isToday = day.date === nowDay
          return (
            <div
              key={day.date}
              role="row"
              aria-selected={selected}
              className="col-span-full grid grid-cols-subgrid gap-x-px"
            >
              <span role="rowheader" className="flex min-w-0">
                <button
                  type="button"
                  onClick={() => onPick(day.date, null)}
                  aria-label={`Open ${dayLabel(day.date)}${isToday ? " (today)" : ""}: ${num(total(day))} ${unit}`}
                  aria-pressed={selected && selectedHour === null}
                  className={cn(
                    "relative flex h-full min-h-7 w-full cursor-pointer items-center gap-1.5 rounded-sm pr-1.5 pl-2.5 whitespace-nowrap tabular-nums transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none",
                    selected
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {selected ? (
                    <span
                      aria-hidden
                      className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary"
                    />
                  ) : null}
                  {isToday ? (
                    <span
                      aria-hidden
                      className="size-1.5 shrink-0 rounded-full bg-foreground"
                    />
                  ) : null}
                  {dayLabel(day.date).replace(/ \w+$/, "")}
                </button>
              </span>
              {HOURS.map((hour) => {
                const v = valueOf(day.hours[hour], metric)
                const isSel = selected && selectedHour === hour
                const isNow = isToday && hour === nowHour
                const tabbable = focus.row === row && focus.col === hour
                return (
                  <button
                    key={hour}
                    ref={(el) => {
                      if (el) cells.current.set(`${row}:${hour}`, el)
                      else cells.current.delete(`${row}:${hour}`)
                    }}
                    type="button"
                    role="gridcell"
                    tabIndex={tabbable ? 0 : -1}
                    aria-selected={isSel}
                    aria-label={`${dayLabel(day.date)} ${clock(hour * 60)}–${clock(hour * 60 + 60)} UTC: ${num(v)} ${unit}`}
                    onMouseEnter={() => setPeek({ row, col: hour })}
                    onFocus={() => {
                      setFocus({ row, col: hour })
                      setPeek({ row, col: hour })
                    }}
                    onKeyDown={(event) => onKey(event, row, hour)}
                    onClick={() => onPick(day.date, isSel ? null : hour)}
                    className={cn(
                      "relative aspect-[5/4] max-h-10 min-h-7 min-w-0 cursor-pointer rounded-sm outline-none ring-inset",
                      isSel
                        ? "ring-2 ring-primary"
                        : "hover:ring-1 hover:ring-foreground/40",
                      "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring",
                      v === 0 ? "bg-muted/40" : HEAT[heatStep(v, max)]
                    )}
                  >
                    {isNow ? (
                      <span
                        aria-hidden
                        className="absolute inset-x-0.5 bottom-0.5 h-0.5 rounded-full bg-foreground"
                      />
                    ) : null}
                  </button>
                )
              })}
              <span
                role="gridcell"
                className={cn(
                  "flex h-full min-h-7 items-center justify-end pr-1.5 text-right tabular-nums",
                  selected
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {num(total(day))}
              </span>
            </div>
          )
        })}
      </div>
      <HeatScale
        max={max}
        unit={unit}
        showNow={now !== undefined}
        readout={
          peek && days[peek.row]
            ? `${dayLabel(days[peek.row].date)} ${clock(peek.col * 60)}–${clock(peek.col * 60 + 60)} · ${num(valueOf(days[peek.row].hours[peek.col], metric))} ${unit}`
            : null
        }
      />
    </div>
  )
}

function HeatScale({
  max,
  unit,
  showNow,
  readout,
}: {
  max: number
  unit: string
  showNow: boolean
  readout: string | null
}) {
  // Each step's real value range, from heatStep itself: a small max leaves
  // steps no value lands on. Empty steps are left out.
  const ranges = new Map<number, { lo: number; hi: number }>()
  for (let v = 1; v <= max; v++) {
    const step = heatStep(v, max)
    const r = ranges.get(step)
    if (r) r.hi = v
    else ranges.set(step, { lo: v, hi: v })
  }
  const steps = [...ranges.entries()].sort(([a], [b]) => a - b)
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <span aria-hidden className="h-3 w-4 rounded-sm bg-muted/40" />0
      </span>
      {steps.map(([step, { lo, hi }], i) => (
        <span
          key={step}
          className="inline-flex items-center gap-1 tabular-nums"
        >
          <span aria-hidden className={cn("h-3 w-4 rounded-sm", HEAT[step])} />
          {lo === hi
            ? num(lo)
            : i === steps.length - 1
              ? `${num(lo)}–${num(hi)}`
              : `${num(lo)}+`}
        </span>
      ))}
      <span>{unit} per hour, UTC</span>
      {showNow ? (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="h-0.5 w-4 bg-foreground" />
          now
        </span>
      ) : null}
      {/* Screen readers get the numbers from the cell's own label. */}
      <span
        aria-hidden
        className="ml-auto min-h-4 font-medium text-foreground tabular-nums"
      >
        {readout}
      </span>
    </div>
  )
}

/** Phones: the week as day buttons (the grid needs the width). */
export function DayPicker({
  days,
  selectedDay,
  metric = "fires",
  now,
  onPick,
}: {
  days: readonly WeekDay[]
  selectedDay: string
  metric?: HeatMetric
  now?: string
  onPick: (day: string) => void
}) {
  const nowDay = now?.slice(0, 10)
  return (
    <div
      role="group"
      aria-label="Day"
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
    >
      {days.map((day) => {
        const selected = day.date === selectedDay
        const isToday = day.date === nowDay
        return (
          <button
            key={day.date}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(day.date)}
            className={cn(
              "grid min-w-0 justify-items-center gap-0.5 rounded-md border px-0.5 py-1.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected
                ? "border-primary bg-primary/10 font-semibold text-foreground hover:bg-primary/15"
                : "border-border text-muted-foreground hover:bg-muted"
            )}
          >
            <span>
              {weekdayLabel(day.date)}
              {isToday ? <span className="sr-only"> (today)</span> : null}
            </span>
            <span className="text-sm text-foreground tabular-nums">
              {day.date.slice(8)}
            </span>
            <span className="tabular-nums">
              {num(metric === "weight" ? day.weight : day.fires)}
            </span>
            {isToday ? (
              <span aria-hidden className="size-1 rounded-full bg-foreground" />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
