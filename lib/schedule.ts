/**
 * Schedule maths for the week grid, the day timeline and the day strip
 * (components/kit/week-grid.tsx, day-timeline.tsx, day-strip.tsx). Pure
 * functions, all UTC, so they are unit-tested without a DOM
 * (tests/schedule.test.ts).
 *
 * A schedule is a list of items, each with a 5-field cron expression
 * (`m h dom mon dow`) and/or explicit fire times. `expandDay` turns them into
 * the day's fires; everything else works on fires.
 */

import { dayParts } from "@/components/kit/date-field-days"
import type { Tone } from "@/components/kit/status-badge"

export const DAY_MINUTES = 1440

// ── Items and fires ───────────────────────────────────────────────────────

/** One scheduled thing: a job, a report, a backup. */
export type ScheduleItem = {
  id: string
  label: string
  /** 5-field cron, UTC: `30 21 * * *`, `*\/15 * * * 1-5`. */
  cron?: string
  /** Fire times (ISO) on top of, or instead of, the cron. */
  at?: readonly string[]
  /** What one fire starts (runs, files, targets); 1 by default. */
  weight?: number
  /** Where the row goes (a detail page). */
  href?: string
  /** A second line under the label ("12 targets", an owner). */
  detail?: string
}

/** One fire of an item. `tone`/`status` are set for fires with an outcome. */
export type Fire = {
  itemId: string
  at: string
  weight: number
  tone?: Tone
  /** The outcome in words ("fired", "missed"); shown in the tooltip. */
  status?: string
}

// ── Cron ──────────────────────────────────────────────────────────────────

export type Cron = {
  minutes: ReadonlySet<number>
  hours: ReadonlySet<number>
  days: ReadonlySet<number>
  months: ReadonlySet<number>
  weekdays: ReadonlySet<number>
  /**
   * dom / dow start with `*` (`*`, `*\/2`): cron ORs the two day fields only
   * when neither does; otherwise a day must match both sets. A stepped
   * `*\/2` still restricts its set, so the sets are always tested.
   */
  anyDay: boolean
  anyWeekday: boolean
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ")
const WEEKDAYS = "sun mon tue wed thu fri sat".split(" ")

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
}

function parseValue(raw: string, names: string[] | null, offset: number) {
  const lower = raw.toLowerCase()
  if (names) {
    const at = names.indexOf(lower)
    if (at >= 0) return at + offset
  }
  if (!/^\d+$/.test(raw)) return Number.NaN
  return Number(raw)
}

function parseField(
  field: string,
  min: number,
  max: number,
  names: string[] | null = null,
  nameOffset = 0
): Set<number> | null {
  const out = new Set<number>()
  for (const part of field.split(",")) {
    const [range, stepRaw] = part.split("/")
    const step = stepRaw === undefined ? 1 : Number(stepRaw)
    if (!Number.isInteger(step) || step < 1) return null
    let lo: number
    let hi: number
    if (range === "*") {
      lo = min
      hi = max
    } else if (range.includes("-")) {
      const [a, b] = range.split("-")
      lo = parseValue(a, names, nameOffset)
      hi = parseValue(b, names, nameOffset)
    } else {
      lo = parseValue(range, names, nameOffset)
      // `5/15` means 5, 20, 35, 50.
      hi = stepRaw === undefined ? lo : max
    }
    if (!Number.isInteger(lo) || !Number.isInteger(hi)) return null
    if (lo < min || hi > max || lo > hi) return null
    for (let v = lo; v <= hi; v += step) out.add(v)
  }
  return out
}

/** A cron expression, or null when it is not one this parser reads. */
export function parseCron(expr: string): Cron | null {
  const text = MACROS[expr.trim().toLowerCase()] ?? expr.trim()
  const fields = text.split(/\s+/)
  if (fields.length !== 5) return null
  const [m, h, dom, mon, dow] = fields
  const minutes = parseField(m, 0, 59)
  const hours = parseField(h, 0, 23)
  const days = parseField(dom, 1, 31)
  const months = parseField(mon, 1, 12, MONTHS, 1)
  const weekdaysRaw = parseField(dow, 0, 7, WEEKDAYS, 0)
  if (!minutes || !hours || !days || !months || !weekdaysRaw) return null
  // 7 is Sunday too.
  const weekdays = new Set([...weekdaysRaw].map((d) => d % 7))
  return {
    minutes,
    hours,
    days,
    months,
    weekdays,
    anyDay: dom === "*" || dom.startsWith("*/"),
    anyWeekday: dow === "*" || dow.startsWith("*/"),
  }
}

/** Does the cron fire on this UTC day (YYYY-MM-DD)? */
export function cronOnDay(cron: Cron, day: string): boolean {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return false
  if (!cron.months.has(date.getUTCMonth() + 1)) return false
  const dom = cron.days.has(date.getUTCDate())
  const dow = cron.weekdays.has(date.getUTCDay())
  // Vixie cron: a `*`-started field (plain or stepped) ANDs with the other;
  // two restricted fields OR. A plain `*` set holds every value, so testing
  // it is the same as skipping it.
  if (cron.anyDay || cron.anyWeekday) return dom && dow
  return dom || dow
}

/** Minutes after 00:00 UTC at which the cron fires on `day`, ascending. */
export function cronMinutes(cron: Cron, day: string): number[] {
  if (!cronOnDay(cron, day)) return []
  const out: number[] = []
  for (const h of [...cron.hours].sort((a, b) => a - b))
    for (const m of [...cron.minutes].sort((a, b) => a - b))
      out.push(h * 60 + m)
  return out
}

const pad = (n: number) => String(n).padStart(2, "0")

/** "21:45" style words for the common shapes; the expression otherwise. */
export function describeCron(expr: string): string {
  const cron = parseCron(expr)
  if (!cron) return expr
  const fields = (MACROS[expr.trim().toLowerCase()] ?? expr.trim()).split(/\s+/)
  const [m, h, dom, mon, dow] = fields
  const everyDay = dom === "*" && mon === "*" && dow === "*"
  const step = /^\*\/(\d+)$/
  if (everyDay && step.test(m) && h === "*")
    return `every ${m.match(step)![1]} min`
  if (everyDay && /^\d+$/.test(m) && h === "*") return `hourly at :${pad(+m)}`
  if (everyDay && /^\d+$/.test(m) && step.test(h))
    return `every ${h.match(step)![1]} h at :${pad(+m)}`
  if (/^\d+$/.test(m) && /^\d+$/.test(h)) {
    const time = `${pad(+h)}:${pad(+m)}`
    if (everyDay) return `daily ${time}`
    if (dom === "*" && mon === "*" && dow === "1-5") return `weekdays ${time}`
    if (dom === "*" && mon === "*" && /^\d$/.test(dow))
      return `${WEEKDAY_SHORT[+dow % 7]} ${time}`
    if (/^\d+$/.test(dom) && mon === "*" && dow === "*")
      return `monthly on the ${dom} ${time}`
  }
  return expr
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/** Every fire of every item on `day` (YYYY-MM-DD, UTC), by time then id. */
export function expandDay(items: readonly ScheduleItem[], day: string): Fire[] {
  const fires: Fire[] = []
  for (const item of items) {
    const weight = item.weight ?? 1
    const seen = new Set<string>()
    const push = (at: string) => {
      if (seen.has(at)) return
      seen.add(at)
      fires.push({ itemId: item.id, at, weight })
    }
    const cron = item.cron ? parseCron(item.cron) : null
    if (cron)
      for (const minute of cronMinutes(cron, day))
        push(`${day}T${clock(minute)}:00Z`)
    // The instant first, then its UTC day: `2026-11-01T23:30:00-02:00` fires
    // on 2 November (01:30Z). An unparseable time is skipped.
    for (const at of item.at ?? []) {
      const instant = new Date(at)
      if (Number.isNaN(instant.getTime())) continue
      const iso = instant.toISOString()
      if (iso.slice(0, 10) === day) push(iso.replace(".000Z", "Z"))
    }
  }
  return fires.sort(
    (a, b) => a.at.localeCompare(b.at) || a.itemId.localeCompare(b.itemId)
  )
}

// ── The axis ──────────────────────────────────────────────────────────────

/** The visible part of the day, in minutes after 00:00 UTC: [start, end). */
export type Range = { start: number; end: number }

export const WHOLE_DAY: Range = { start: 0, end: DAY_MINUTES }

/** One hour of the day (`hour` 0–23), or the whole day for anything else. */
export function hourRange(hour: number | null): Range {
  if (hour === null || !Number.isInteger(hour) || hour < 0 || hour > 23)
    return WHOLE_DAY
  return { start: hour * 60, end: hour * 60 + 60 }
}

/** Minutes after 00:00 UTC of an ISO timestamp (seconds count as fractions). */
export function minuteOfDay(iso: string): number {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 0
  return (
    date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
  )
}

/** "21:45" from minutes after midnight (1440 prints as "24:00"). */
export function clock(minutes: number): string {
  const whole = Math.max(0, Math.min(DAY_MINUTES, Math.floor(minutes)))
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}

export const inRange = (minute: number, range: Range) =>
  minute >= range.start && minute < range.end

/** Where a minute sits on the axis, 0–100 (%), clamped. */
export function xPercent(minute: number, range: Range): number {
  const span = range.end - range.start
  if (span <= 0) return 0
  const pct = ((minute - range.start) / span) * 100
  return Math.max(0, Math.min(100, pct))
}

export type Tick = { minute: number; label: string; major: boolean }

/**
 * Axis ticks: the whole day gets every hour (labelled every `labelEvery`
 * hours, 3 by default); an hour window gets every 5 minutes, labelled every 15.
 */
export function axisTicks(range: Range, labelEvery = 3): Tick[] {
  const span = range.end - range.start
  const step = span <= 60 ? 5 : 60
  const label = span <= 60 ? 15 : labelEvery * 60
  const ticks: Tick[] = []
  for (let m = range.start; m <= range.end; m += step)
    ticks.push({
      minute: m,
      label: clock(m),
      major: (m - range.start) % label === 0,
    })
  return ticks
}

/** The "now" line's minute when `now` falls on `day` (YYYY-MM-DD), else null. */
export function nowMinute(now: string | null | undefined, day: string) {
  if (!now || now.slice(0, 10) !== day) return null
  return minuteOfDay(now)
}

// ── Tones ─────────────────────────────────────────────────────────────────

/** Worst first: a merged mark or a row shows its worst fire. */
const TONE_ORDER: Tone[] = ["danger", "warn", "info", "ok", "neutral"]

/** The worst tone among fires; null when none carries one. */
export function worstTone(fires: readonly Pick<Fire, "tone">[]): Tone | null {
  let best = TONE_ORDER.length
  for (const fire of fires) {
    if (!fire.tone) continue
    const at = TONE_ORDER.indexOf(fire.tone)
    if (at < best) best = at
  }
  return best < TONE_ORDER.length ? TONE_ORDER[best] : null
}

// ── Marks on a row's track ────────────────────────────────────────────────

export type Mark = {
  key: string
  /** Minute of the first fire in the mark. */
  minute: number
  /** Minute of the last fire (the same as `minute` for a single fire). */
  until: number
  left: number
  /** Width in % (0 for a single fire: drawn at its minimum width). */
  width: number
  fires: Fire[]
  tone: Tone | null
}

/**
 * A row's fires as marks on the visible range. Fires closer than `minGap`
 * percent of the track (an every-5-minutes cron on the whole-day axis) merge
 * into one mark spanning them, so a track never has overlapping marks.
 */
export function layoutMarks(
  fires: readonly Fire[],
  range: Range,
  minGap = 0.8
): Mark[] {
  const visible = fires
    .map((fire) => ({ fire, minute: minuteOfDay(fire.at) }))
    .filter(({ minute }) => inRange(minute, range))
    .sort((a, b) => a.minute - b.minute)
  const marks: Mark[] = []
  for (const { fire, minute } of visible) {
    const x = xPercent(minute, range)
    const last = marks[marks.length - 1]
    if (last && x - xPercent(last.until, range) < minGap) {
      last.fires.push(fire)
      last.until = minute
      last.width = x - last.left
      continue
    }
    marks.push({
      key: "",
      minute,
      until: minute,
      left: x,
      width: 0,
      fires: [fire],
      tone: null,
    })
  }
  for (const mark of marks) {
    mark.tone = worstTone(mark.fires)
    mark.key = `${mark.minute}-${mark.fires.length}`
  }
  return marks
}

// ── The density strip ─────────────────────────────────────────────────────

export type Bin = { start: number; end: number; fires: number; weight: number }

/** Fires per `size`-minute bin across the range (empty bins included). */
export function binFires(
  fires: readonly Pick<Fire, "at" | "weight">[],
  range: Range,
  size: number
): Bin[] {
  const count = Math.max(1, Math.ceil((range.end - range.start) / size))
  const bins: Bin[] = Array.from({ length: count }, (_, i) => ({
    start: range.start + i * size,
    end: Math.min(range.end, range.start + (i + 1) * size),
    fires: 0,
    weight: 0,
  }))
  for (const fire of fires) {
    const minute = minuteOfDay(fire.at)
    if (!inRange(minute, range)) continue
    const bin = bins[Math.floor((minute - range.start) / size)]
    if (!bin) continue
    bin.fires += 1
    bin.weight += fire.weight
  }
  return bins
}

// ── The week grid ─────────────────────────────────────────────────────────

export type WeekHour = { fires: number; weight: number }

export type WeekDay = {
  date: string
  hours: WeekHour[]
  fires: number
  weight: number
}

/** `days` days from `start` (YYYY-MM-DD), each with its 24 UTC hours. */
export function weekOf(
  items: readonly ScheduleItem[],
  start: string,
  days = 7
): WeekDay[] {
  return Array.from({ length: days }, (_, i) => {
    const date = shiftDay(start, i)
    const hours: WeekHour[] = Array.from({ length: 24 }, () => ({
      fires: 0,
      weight: 0,
    }))
    let fires = 0
    let weight = 0
    for (const fire of expandDay(items, date)) {
      const hour = hours[Math.floor(minuteOfDay(fire.at) / 60)]
      hour.fires += 1
      hour.weight += fire.weight
      fires += 1
      weight += fire.weight
    }
    return { date, hours, fires, weight }
  })
}

/**
 * A heat step 0–5 for a value against the week's maximum. Square-root scale,
 * so quiet hours still read against the rush; any value above zero is at
 * least step 1.
 */
export function heatStep(value: number, max: number, steps = 5): number {
  if (value <= 0 || max <= 0) return 0
  const t = Math.sqrt(Math.min(value, max) / max)
  return Math.max(1, Math.min(steps, Math.ceil(t * steps)))
}

/** YYYY-MM-DD shifted by whole days (UTC). */
export function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** A real calendar day, `YYYY-MM-DD` exactly (not 2026-02-31). */
export const isDay = (value: string) => dayParts(value) !== null

const MONTH_SHORT = MONTHS.map((m) => m[0].toUpperCase() + m.slice(1))

/** "Tue 3 Nov" */
export function dayLabel(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return `${WEEKDAY_SHORT[date.getUTCDay()]} ${date.getUTCDate()} ${MONTH_SHORT[date.getUTCMonth()]}`
}

/** "Tue" */
export function weekdayLabel(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? "" : WEEKDAY_SHORT[date.getUTCDay()]
}

/**
 * The next cell for an arrow key in a rows × cols grid (roving tab stop).
 * Home/End go to the row's ends; returns the same cell for other keys.
 */
export function moveCell(
  at: { row: number; col: number },
  key: string,
  rows: number,
  cols: number
): { row: number; col: number } {
  const clamp = (v: number, n: number) => Math.max(0, Math.min(n - 1, v))
  switch (key) {
    case "ArrowLeft":
      return { row: at.row, col: clamp(at.col - 1, cols) }
    case "ArrowRight":
      return { row: at.row, col: clamp(at.col + 1, cols) }
    case "ArrowUp":
      return { row: clamp(at.row - 1, rows), col: at.col }
    case "ArrowDown":
      return { row: clamp(at.row + 1, rows), col: at.col }
    case "Home":
      return { row: at.row, col: 0 }
    case "End":
      return { row: at.row, col: cols - 1 }
    default:
      return at
  }
}

// ── The day strip (one cell per day over a period) ────────────────────────

/** Every UTC day from `from` to `to`, both included (at most 400). */
export function periodDays(from: string, to: string): string[] {
  const start = Date.parse(`${from.slice(0, 10)}T00:00:00Z`)
  const end = Date.parse(`${to.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return []
  const out: string[] = []
  for (let t = start; t <= end && out.length < 400; t += 86_400_000)
    out.push(new Date(t).toISOString().slice(0, 10))
  return out
}
