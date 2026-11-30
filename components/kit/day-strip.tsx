import type { Tone } from "@/components/kit/status-badge"
import { periodDays } from "@/lib/schedule"
import { cn } from "@/lib/utils"

/** One day's outcome: its worst tone and, for the tooltip, the word for it. */
export type StripDay = { day: string; tone: Tone; label: string }

/**
 * Height carries the tone as well as colour: danger fills the cell, warn
 * 60 %, ok is a hairline, so the strip reads in greyscale too.
 */
const CELL: Record<Tone, string> = {
  danger: "h-full bg-destructive",
  warn: "h-[60%] bg-warn",
  ok: "h-[3px] bg-ok/70",
  info: "h-full bg-info/30",
  neutral: "h-full bg-muted-foreground/40",
}

const EMPTY = "h-px w-full border-t border-dotted border-muted-foreground/40"

/**
 * The worst outcome per UTC day over a period, one thin cell per day, all
 * centred on the strip's middle line (so it sits level with the name beside
 * it in a row). A day missing from `days` is drawn as an empty dotted cell.
 * One image with a text summary; each cell's day and label is its tooltip.
 *
 *   <DayStrip days={days} from="2026-10-23" to="2026-11-21" />
 */
export function DayStrip({
  days,
  from,
  to,
  empty = "no data",
  size = "sm",
  className,
}: {
  days: readonly StripDay[]
  /** First and last day (YYYY-MM-DD or ISO), both included. */
  from: string
  to: string
  /** The word for a day with nothing. */
  empty?: string
  size?: "sm" | "md"
  className?: string
}) {
  const all = periodDays(from, to)
  // One entry per drawn day: what the cells show is what the summary says
  // (days outside the period and duplicates never reach either).
  const byDay = visibleDays(days, all)
  return (
    <div
      role="img"
      aria-label={stripSummary([...byDay.values()], all.length, empty)}
      // Fluid: the cells share the strip's width (8px at most each).
      className={cn(
        "flex w-full min-w-0 cursor-default items-center gap-px",
        className
      )}
    >
      {all.map((day) => {
        const entry = byDay.get(day)
        return (
          <span
            key={day}
            title={`${day}: ${entry ? entry.label : empty}`}
            className={cn(
              "flex max-w-2 min-w-px flex-1 items-center",
              size === "md" ? "h-4" : "h-3.5"
            )}
          >
            {entry ? (
              <span className={cn("w-full rounded-[1px]", CELL[entry.tone])} />
            ) : (
              <span className={EMPTY} />
            )}
          </span>
        )
      })}
    </div>
  )
}

const WORST_FIRST: Tone[] = ["danger", "warn", "ok", "info", "neutral"]

/**
 * The entries a strip draws, by day: only days in `period`, and one per day
 * (the worst tone, when `days` repeats one).
 */
export function visibleDays(
  days: readonly StripDay[],
  period: readonly string[]
): Map<string, StripDay> {
  const inPeriod = new Set(period)
  const byDay = new Map<string, StripDay>()
  for (const entry of days) {
    if (!inPeriod.has(entry.day)) continue
    const seen = byDay.get(entry.day)
    if (
      !seen ||
      WORST_FIRST.indexOf(entry.tone) < WORST_FIRST.indexOf(seen.tone)
    )
      byDay.set(entry.day, entry)
  }
  return byDay
}

/**
 * "30 days: 2 failed, 1 slow, 4 ok, 23 no data" (labels in tone order).
 * `days` are the drawn ones, one per day (`visibleDays`).
 */
export function stripSummary(
  days: readonly StripDay[],
  total: number,
  empty = "no data"
): string {
  const counts = new Map<string, number>()
  for (const tone of WORST_FIRST)
    for (const d of days)
      if (d.tone === tone) counts.set(d.label, (counts.get(d.label) ?? 0) + 1)
  const parts = [...counts].map(([label, n]) => `${n} ${label.toLowerCase()}`)
  const gaps = Math.max(0, total - days.length)
  if (gaps > 0) parts.push(`${gaps} ${empty}`)
  return `${total} days: ${parts.join(", ") || empty}`
}

const DAY_LABEL = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

/**
 * The day axis for full-width strips (`[&>span]:max-w-none` on the strip):
 * the first day, a tick every 7 days (the middle one named) and the last
 * day. Put it right above the strips it labels, in the same column.
 * Decorative: the strips' tooltips and summaries carry the dates.
 */
export function DayAxis({
  from,
  to,
  className,
}: {
  from: string
  to: string
  className?: string
}) {
  const all = periodDays(from, to)
  const n = all.length
  if (!n) return null
  const weekly = all.flatMap((day, i) =>
    i > 0 && i < n - 1 && i % 7 === 0 ? [{ day, i }] : []
  )
  const mid = weekly.length
    ? weekly.reduce((a, b) =>
        Math.abs(b.i - n / 2) < Math.abs(a.i - n / 2) ? b : a
      )
    : null
  const at = (i: number) => `${((i + 0.5) / n) * 100}%`
  const label = (day: string) =>
    DAY_LABEL.format(Date.parse(`${day}T00:00:00Z`))
  return (
    <div
      aria-hidden
      className={cn(
        "relative h-4 min-w-0 text-xs leading-4 text-muted-foreground tabular-nums",
        className
      )}
    >
      {weekly.map(({ day, i }) => (
        <span
          key={`tick-${day}`}
          className="absolute bottom-0 h-1 w-px bg-border"
          style={{ left: at(i) }}
        />
      ))}
      <span className="absolute top-0 left-0 whitespace-nowrap">
        {label(all[0])}
      </span>
      {mid && n >= 14 ? (
        <span
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
          style={{ left: at(mid.i) }}
        >
          {label(mid.day)}
        </span>
      ) : null}
      {n > 1 ? (
        <span className="absolute top-0 right-0 whitespace-nowrap">
          {label(all[n - 1])}
        </span>
      ) : null}
    </div>
  )
}

/** What a strip's cells mean: one line, the cells drawn as in the strip. */
export function DayStripLegend({
  items,
  empty = "No data",
  className,
}: {
  items: readonly { tone: Tone; label: string }[]
  /** The empty cell's entry; null leaves it out. */
  empty?: string | null
  className?: string
}) {
  return (
    <ul
      aria-label="Day strip legend"
      className={cn(
        "flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground",
        className
      )}
    >
      {items.map(({ tone, label }) => (
        <li key={label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="flex h-3.5 w-2 items-center">
            <span className={cn("w-full rounded-[1px]", CELL[tone])} />
          </span>
          {label}
        </li>
      ))}
      {empty ? (
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="flex h-3.5 w-2 items-center">
            <span className={EMPTY} />
          </span>
          {empty}
        </li>
      ) : null}
    </ul>
  )
}
