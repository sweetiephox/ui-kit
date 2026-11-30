"use client"

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"

import { ShowAllButton, useCapped } from "@/components/kit/capped-list"
import { RowLink } from "@/components/kit/row-link"
import { StatusBadge, type Tone } from "@/components/kit/status-badge"
import { num, plural } from "@/lib/format"
import {
  axisTicks,
  binFires,
  clock,
  describeCron,
  layoutMarks,
  minuteOfDay,
  xPercent,
  type Fire,
  type Mark,
  type Range,
  type ScheduleItem,
  type Tick,
} from "@/lib/schedule"
import { cn } from "@/lib/utils"
import { safeHref } from "@/lib/safe-href"
import { useGuardedPush } from "@/components/kit/leave-guard"

/** The room one hour label needs: "00:00" (about 34px at text-xs) and a gap. */
const LABEL_SPACE = 44

/** The gutter: labels on the left of every row and of the axis. */
const ROW =
  "grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]"

/**
 * A fire's mark by its outcome tone. Shape carries meaning too: `info`
 * (still waiting) is hollow and dashed, `neutral` (no evidence) a muted
 * outline, so colour is never the only signal. Fires without a tone (other
 * days, or no outcomes at all) are plain grey.
 */
export const FIRE_MARK: Record<Tone | "none", string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-destructive",
  info: "border border-dashed border-info bg-background",
  neutral: "border border-muted-foreground/60 bg-muted",
  none: "bg-muted-foreground/80",
}

export function FireSwatch({
  tone,
  className,
}: {
  tone: Tone | null
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block h-3.5 w-1.5 shrink-0 rounded-sm",
        FIRE_MARK[tone ?? "none"],
        className
      )}
    />
  )
}

/** What the mark tones mean, one line under the timeline. */
export function FireLegend({
  items,
  className,
}: {
  items: readonly { tone: Tone; label: string }[]
  className?: string
}) {
  return (
    <ul
      aria-label="Fire states"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground",
        className
      )}
    >
      {items.map(({ tone, label }) => (
        <li key={tone} className="inline-flex items-center gap-1.5">
          <FireSwatch tone={tone} />
          {label}
        </li>
      ))}
    </ul>
  )
}

/** Rows shown before "Show all". */
const ROW_CAP = 40

type Hover = {
  mark: Mark
  el: HTMLElement
  rect: DOMRect
  id: string
} | null

type Row = { item: ScheduleItem; fires: Fire[]; first: number; weight: number }

/**
 * One day on a 00:00–24:00 UTC axis (or one hour of it, `hourRange(h)`): a
 * density strip, then one row per item that fires, ordered by first fire.
 * Each mark is a fire (close fires merge into one span); hover shows what
 * fired, click opens the item. A row with `href` opens as a whole row. Pass
 * `nowMin` (from `nowMinute`) on today for the now line and shaded past.
 *
 *   const fires = expandDay(items, day)
 *   <DayTimeline items={items} fires={fires} range={WHOLE_DAY}
 *     nowMin={nowMinute(NOW, day)} onPickHour={setHour} />
 */
export function DayTimeline({
  items,
  fires,
  range,
  nowMin = null,
  onPickHour,
  weightLabel = "Starts",
  noun = "jobs",
}: {
  items: readonly ScheduleItem[]
  /** The day's fires (`expandDay`), optionally with `tone`/`status`. */
  fires: readonly Fire[]
  range: Range
  nowMin?: number | null
  /** The density strip zooms into an hour (whole-day view only). */
  onPickHour?: (hour: number) => void
  /** Caption over the density strip. */
  weightLabel?: string
  /** Plural noun for the rows ("jobs", "reports"). */
  noun?: string
}) {
  const [hover, setHover] = useState<Hover>(null)

  const hovering = hover !== null
  useEffect(() => {
    if (!hovering) return
    const follow = () =>
      setHover((current) => {
        if (!current) return current
        if (!current.el.isConnected) return null
        return { ...current, rect: current.el.getBoundingClientRect() }
      })
    window.addEventListener("scroll", follow, { capture: true, passive: true })
    window.addEventListener("resize", follow)
    return () => {
      window.removeEventListener("scroll", follow, { capture: true })
      window.removeEventListener("resize", follow)
    }
  }, [hovering])

  const showTip = useCallback(
    (mark: Mark, el: HTMLElement, id: string) =>
      setHover({ mark, el, rect: el.getBoundingClientRect(), id }),
    []
  )
  const hideTip = useCallback(() => setHover(null), [])

  const rows = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]))
    const out = new Map<string, Row>()
    for (const fire of fires) {
      const item = byId.get(fire.itemId)
      if (!item) continue
      const minute = minuteOfDay(fire.at)
      const row = out.get(item.id)
      if (row) {
        row.fires.push(fire)
        row.first = Math.min(row.first, minute)
        row.weight += fire.weight
      } else
        out.set(item.id, {
          item,
          fires: [fire],
          first: minute,
          weight: fire.weight,
        })
    }
    return [...out.values()]
      .filter((row) =>
        row.fires.some((f) => {
          const m = minuteOfDay(f.at)
          return m >= range.start && m < range.end
        })
      )
      .sort(
        (a, b) => a.first - b.first || a.item.label.localeCompare(b.item.label)
      )
  }, [items, fires, range])

  const labels = useMemo(
    () => new Map(items.map((item) => [item.id, item.label])),
    [items]
  )

  const isDay = range.end - range.start > 60
  const ticks = useMemo(() => axisTicks(range), [range])
  const majors = ticks.filter((t) => t.major)
  // Thin the hour labels to the axis's measured width: every 1st, 2nd, 4th
  // or 8th label, so "00:00" and "03:00" never run into each other. Until
  // it is measured (server render), every other label below lg.
  const axisRef = useRef<HTMLDivElement>(null)
  const [axisWidth, setAxisWidth] = useState<number | null>(null)
  useEffect(() => {
    const el = axisRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => setAxisWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const labelEvery =
    axisWidth === null
      ? null
      : ([1, 2, 4, 8].find(
          (k) => (axisWidth / Math.max(1, majors.length - 1)) * k >= LABEL_SPACE
        ) ?? 8)
  const nowX =
    nowMin !== null && nowMin >= range.start && nowMin <= range.end
      ? xPercent(nowMin, range)
      : nowMin !== null && nowMin > range.end
        ? 100
        : null

  const capped = useCapped(rows, ROW_CAP)
  const listId = useId()

  return (
    <div className="grid gap-2">
      <div className="relative min-w-0 surface">
        <div className="sticky top-0 z-20 rounded-t-[inherit] border-b bg-card/95 backdrop-blur-sm">
          <div className={cn(ROW, "items-end")}>
            <div className="px-3 pt-2 pb-1 text-xs text-muted-foreground">
              {isDay
                ? weightLabel
                : `${clock(range.start)}–${clock(range.end)} UTC`}
            </div>
            <div className="relative mx-5 min-w-0">
              <DensityStrip
                fires={fires}
                range={range}
                weightLabel={weightLabel}
                onPickHour={isDay ? onPickHour : undefined}
              />
            </div>
          </div>
          <div className={ROW}>
            <div className="px-3 pb-1.5 text-xs text-muted-foreground">
              {rows.length ? `${num(rows.length)} ${noun}` : null}
            </div>
            <div
              ref={axisRef}
              aria-hidden
              className="relative mx-5 h-6 min-w-0"
            >
              {majors.map((t, i) => (
                <span
                  key={t.minute}
                  style={{ left: `${xPercent(t.minute, range)}%` }}
                  className={cn(
                    "absolute top-0.5 -translate-x-1/2 text-xs leading-4 text-muted-foreground tabular-nums",
                    labelEvery === null
                      ? (t.minute - range.start) % (isDay ? 360 : 30) !== 0 &&
                          "max-lg:hidden"
                      : i % labelEvery !== 0 && "hidden"
                  )}
                >
                  {t.label}
                </span>
              ))}
              {nowX !== null && nowX < 100 ? (
                <span
                  style={{ left: `${nowX}%` }}
                  className="absolute bottom-0 z-10 h-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
                />
              ) : null}
            </div>
          </div>
        </div>

        {/* scroll-mt: the sticky axis must not hide a focused row link. */}
        <ul
          id={listId}
          aria-label={`${noun} by first fire`}
          className="relative [&_a]:scroll-mt-28"
        >
          {capped.shown.map((row) => (
            <TimelineRow
              key={row.item.id}
              row={row}
              range={range}
              ticks={ticks}
              nowX={nowX}
              onTip={showTip}
              onUntip={hideTip}
            />
          ))}
        </ul>

        {/* Portalled: an ancestor's transform would turn `fixed` into page coordinates. */}
        {hover
          ? createPortal(
              <FireTip hover={hover} labels={labels} />,
              document.body
            )
          : null}
      </div>
      <ShowAllButton capped={capped} noun={noun} controls={listId} />
    </div>
  )
}

// ── Density strip ─────────────────────────────────────────────────────────

function DensityStrip({
  fires,
  range,
  weightLabel,
  onPickHour,
}: {
  fires: readonly Fire[]
  range: Range
  weightLabel: string
  onPickHour?: (hour: number) => void
}) {
  const size = range.end - range.start > 60 ? 15 : 1
  const bins = useMemo(() => binFires(fires, range, size), [fires, range, size])
  const max = Math.max(1, ...bins.map((b) => b.weight))
  // Zoom targets: one real button per hour over the bars, not 96 clickable bars.
  const hours = useMemo(() => {
    if (!onPickHour) return []
    const out: { hour: number; weight: number; fires: number }[] = []
    for (let h = Math.floor(range.start / 60); h < range.end / 60; h++) {
      const inHour = bins.filter((b) => Math.floor(b.start / 60) === h)
      out.push({
        hour: h,
        weight: inHour.reduce((n, b) => n + b.weight, 0),
        fires: inHour.reduce((n, b) => n + b.fires, 0),
      })
    }
    return out
  }, [bins, range, onPickHour])
  return (
    <div className="relative h-9">
      <div aria-hidden className="flex h-full items-end gap-px">
        {bins.map((bin) => {
          const h = bin.weight
            ? Math.max(8, Math.sqrt(bin.weight / max) * 100)
            : 0
          return (
            <div
              key={bin.start}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <div
                style={{ height: `${h}%` }}
                className="w-full rounded-t-[1px] bg-muted-foreground/45"
              />
            </div>
          )
        })}
      </div>
      {onPickHour ? (
        <div
          className="absolute inset-0 flex"
          role="group"
          aria-label="Zoom to an hour"
        >
          {hours.map((h) => (
            <button
              key={h.hour}
              type="button"
              onClick={() => onPickHour(h.hour)}
              aria-label={`${clock(h.hour * 60)}–${clock(h.hour * 60 + 60)}: ${num(h.weight)} ${weightLabel.toLowerCase()} in ${plural(h.fires, "fire")}. Zoom to this hour`}
              className="h-full min-w-0 flex-1 cursor-zoom-in rounded-sm outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

// ── Rows ──────────────────────────────────────────────────────────────────

type RowProps = {
  row: Row
  range: Range
  ticks: Tick[]
  nowX: number | null
  onTip: (mark: Mark, el: HTMLElement, id: string) => void
  onUntip: () => void
}

const TimelineRow = memo(function TimelineRow({
  row,
  range,
  ticks,
  nowX,
  onTip,
  onUntip,
}: RowProps) {
  const { item } = row
  // Data-supplied: an off-site or malformed href leaves the row unlinked.
  const href = safeHref(item.href)
  return (
    // Off-screen rows keep their place: 52px content + 1px border.
    <li
      className={cn(
        "border-b [contain-intrinsic-size:auto_52px] [content-visibility:auto] last:border-b-0",
        href && "row-host",
        ROW,
        "h-[53px] items-stretch last:h-13"
      )}
    >
      {href ? <RowLink href={href} label={`Open ${item.label}`} /> : null}
      <div className="grid min-w-0 content-center gap-0.5 px-3 text-sm">
        <span className="flex min-w-0 items-center gap-x-1.5 leading-5 whitespace-nowrap">
          <span className="truncate font-medium" title={item.label}>
            {item.label}
          </span>
          {item.cron ? (
            <code
              translate="no"
              className="shrink-0 font-mono text-xs text-muted-foreground max-lg:hidden"
            >
              {item.cron}
            </code>
          ) : null}
        </span>
        <span className="flex min-w-0 items-center gap-x-2 text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
          <span className="truncate">
            {item.detail ?? (item.cron ? describeCron(item.cron) : null)}
          </span>
          <span className="shrink-0">{plural(row.fires.length, "fire")}</span>
        </span>
      </div>
      <Track
        rowKey={item.id}
        href={href}
        fires={row.fires}
        range={range}
        ticks={ticks}
        nowX={nowX}
        onTip={onTip}
        onUntip={onUntip}
      />
    </li>
  )
})

// ── Track and marks ───────────────────────────────────────────────────────

function Track({
  rowKey,
  href,
  fires,
  range,
  ticks,
  nowX,
  onTip,
  onUntip,
}: {
  rowKey: string
  href?: string
  fires: Fire[]
  range: Range
  ticks: Tick[]
  nowX: number | null
  onTip: RowProps["onTip"]
  onUntip: () => void
}) {
  const push = useGuardedPush()
  const marks = useMemo(() => layoutMarks(fires, range), [fires, range])
  return (
    // Clicks between marks fall through to the row's link.
    <div data-slot="plot" className="pointer-events-none relative mx-5 min-w-0">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {ticks.map((t) => (
          <span
            key={t.minute}
            style={{ left: `${xPercent(t.minute, range)}%` }}
            className={cn(
              "absolute inset-y-0 w-px",
              t.major ? "bg-border" : "bg-border/40"
            )}
          />
        ))}
        {nowX !== null ? (
          <>
            <span
              style={{ width: `${nowX}%` }}
              className="absolute inset-y-0 left-0 bg-muted/45"
            />
            {nowX < 100 ? (
              <span
                style={{ left: `${nowX}%` }}
                className="absolute inset-y-0 z-10 w-px bg-foreground/80"
              />
            ) : null}
          </>
        ) : null}
      </div>
      <div className="relative h-full min-h-13">
        {marks.map((mark) => {
          const id = `tip-${rowKey}-${mark.key}`.replace(/[^a-z0-9-]/gi, "-")
          return (
            // The row is already this target: a mark is a mouse shortcut
            // with a tooltip, not another Tab stop.
            <button
              key={mark.key}
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={href ? () => push(href) : undefined}
              onMouseEnter={(e) => onTip(mark, e.currentTarget, id)}
              onMouseLeave={onUntip}
              style={{
                left: `${mark.left}%`,
                width:
                  mark.width > 0 ? `calc(${mark.width}% + 6px)` : undefined,
              }}
              className={cn(
                "group pointer-events-auto absolute top-1/2 z-[5] flex h-6 min-w-1.5 -translate-x-[3px] -translate-y-1/2 items-center rounded-sm outline-none",
                "before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']",
                href ? "cursor-pointer" : "cursor-default"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "block h-full w-full rounded-sm group-hover:brightness-90",
                  FIRE_MARK[mark.tone ?? "none"]
                )}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Tooltip ───────────────────────────────────────────────────────────────

const TIP_W = 320
/** Items a tooltip lists before "+N more". */
const TIP_ITEMS = 4

function FireTip({
  hover,
  labels,
}: {
  hover: NonNullable<Hover>
  labels: Map<string, string>
}) {
  const { mark, rect, id } = hover
  const vw = window.innerWidth
  const vh = window.innerHeight
  const left = Math.max(
    8,
    Math.min(vw - TIP_W - 8, rect.left + rect.width / 2 - TIP_W / 2)
  )
  // The side with more room, and never taller than it.
  const below = rect.top < vh - rect.bottom
  const room = Math.max(120, (below ? vh - rect.bottom : rect.top) - 16)
  const style: React.CSSProperties = below
    ? { left, top: rect.bottom + 8, width: TIP_W, maxHeight: room }
    : { left, bottom: vh - rect.top + 8, width: TIP_W, maxHeight: room }

  return (
    <div
      id={id}
      role="tooltip"
      style={style}
      className="pointer-events-none fixed z-50 grid content-start gap-2 overflow-hidden rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-md"
    >
      <p className="font-medium tabular-nums">
        {mark.until !== mark.minute
          ? `${clock(mark.minute)}–${clock(mark.until)} UTC`
          : `${clock(mark.minute)} UTC`}
        {mark.fires.length > 1 ? (
          <span className="font-normal text-muted-foreground">
            {" "}
            · {plural(mark.fires.length, "fire")}
          </span>
        ) : null}
      </p>
      <ul className="grid gap-1.5">
        {mark.fires.slice(0, TIP_ITEMS).map((fire) => (
          <li
            key={`${fire.itemId}-${fire.at}`}
            className="flex min-w-0 items-center gap-1.5"
          >
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {clock(minuteOfDay(fire.at))}
            </span>
            <span className="min-w-0 truncate font-medium">
              {labels.get(fire.itemId) ?? fire.itemId}
            </span>
            {fire.weight !== 1 ? (
              <span className="shrink-0 text-muted-foreground tabular-nums">
                ×{num(fire.weight)}
              </span>
            ) : null}
            {fire.tone && fire.status ? (
              <StatusBadge
                className="ml-auto shrink-0"
                look={{ tone: fire.tone, label: fire.status }}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {mark.fires.length > TIP_ITEMS ? (
        <p className="text-muted-foreground tabular-nums">
          +{plural(mark.fires.length - TIP_ITEMS, "more fire")}
        </p>
      ) : null}
    </div>
  )
}
