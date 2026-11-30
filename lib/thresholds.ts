/**
 * Threshold math for ThresholdChart (components/kit/threshold-chart.tsx),
 * kept pure so it is testable without a chart: which level a value is at,
 * the shaded zones a set of limits draws, the y-axis top and ticks, and the
 * chart's text summary.
 *
 * A limit set has up to four bands. "above" limits fire when a value is
 * strictly greater, "below" limits when it is strictly smaller:
 *
 *   crit_above ─────────── critical zone above
 *   warn_above ─────────── warning zone between the two
 *              (normal)
 *   warn_below ─────────── warning zone between the two
 *   crit_below ─────────── critical zone below
 */

import type { Tone } from "@/components/kit/status-badge"

export type BandKey = "crit_above" | "warn_above" | "warn_below" | "crit_below"

/** Top to bottom, the order the tooltip reads them. */
export const BAND_KEYS: readonly BandKey[] = [
  "crit_above",
  "warn_above",
  "warn_below",
  "crit_below",
]

export const BAND_LABEL: Record<BandKey, string> = {
  crit_above: "Critical above",
  warn_above: "Warning above",
  warn_below: "Warning below",
  crit_below: "Critical below",
}

export type Thresholds = Partial<Record<BandKey, number | null>>

export type Level = "ok" | "warn" | "crit"

/** A level wears a kit tone, so a chart's warning is every badge's warning. */
export const LEVEL_TONE: Record<Level, Tone> = {
  ok: "ok",
  warn: "warn",
  crit: "danger",
}

export const LEVEL_LABEL: Record<Level, string> = {
  ok: "Normal",
  warn: "Warning",
  crit: "Critical",
}

export const bandLevel = (band: BandKey): Exclude<Level, "ok"> =>
  band.startsWith("crit") ? "crit" : "warn"

const finite = (v: number | null | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v)

/** The level a value is at under a limit set; null for no value. */
export function levelOf(
  value: number | null | undefined,
  limits: Thresholds | null | undefined
): Level | null {
  if (!finite(value)) return null
  if (!limits) return "ok"
  const { crit_above, warn_above, warn_below, crit_below } = limits
  if (
    (finite(crit_above) && value > crit_above) ||
    (finite(crit_below) && value < crit_below)
  )
    return "crit"
  if (
    (finite(warn_above) && value > warn_above) ||
    (finite(warn_below) && value < warn_below)
  )
    return "warn"
  return "ok"
}

export type Zone = { from: number; to: number; level: Exclude<Level, "ok"> }

/**
 * The shaded zones a limit set draws between `bottom` and `top`: critical
 * beyond each crit limit, warning between a warn limit and its crit limit
 * (or the edge). Clamped to the plot; a zone with no height is left out,
 * so a warn limit past its crit limit draws only the critical zone.
 */
export function zones(
  limits: Thresholds | null | undefined,
  top: number,
  bottom = 0
): Zone[] {
  if (!limits || !(top > bottom)) return []
  const clamp = (v: number) => Math.min(top, Math.max(bottom, v))
  const out: Zone[] = []
  const push = (from: number, to: number, level: Zone["level"]) => {
    const a = clamp(from)
    const b = clamp(to)
    if (b > a) out.push({ from: a, to: b, level })
  }
  const { crit_above, warn_above, warn_below, crit_below } = limits
  if (finite(crit_above)) push(crit_above, top, "crit")
  if (finite(warn_above))
    push(warn_above, finite(crit_above) ? crit_above : top, "warn")
  if (finite(warn_below))
    push(finite(crit_below) ? crit_below : bottom, warn_below, "warn")
  if (finite(crit_below)) push(bottom, crit_below, "crit")
  return out
}

/** Bands any of the limit sets sets, in BAND_KEYS order. */
export function bandsPresent(
  sets: ReadonlyArray<Thresholds | null | undefined>
): BandKey[] {
  return BAND_KEYS.filter((band) => sets.some((s) => finite(s?.[band])))
}

/**
 * The y-axis top: the largest value, baseline or limit, plus 8% head room.
 * An "above" limit far over the data (more than 3× the top) would squash
 * the line, so it is left off the plot rather than stretching it.
 */
export function chartTop(
  values: ReadonlyArray<number | null | undefined>,
  sets: ReadonlyArray<Thresholds | null | undefined>
): number {
  let top = 0
  for (const v of values) if (finite(v) && v > top) top = v
  for (const s of sets)
    for (const v of [s?.warn_below, s?.crit_below])
      if (finite(v) && v > top) top = v
  const cap = top > 0 ? top * 3 : Infinity
  for (const s of sets)
    for (const v of [s?.warn_above, s?.crit_above])
      if (finite(v) && v > top && v <= cap) top = v
  return top > 0 ? top * 1.08 : 1
}

/** Round ticks from 0 to at least `top` (steps of 1, 2, 2.5 or 5 × 10ⁿ). */
export function niceTicks(top: number, count = 4): number[] {
  if (!(top > 0)) return [0, 1]
  const raw = top / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag
  const ticks: number[] = []
  for (let t = 0; t < top + step * 1e-9; t += step) ticks.push(t)
  if (ticks[ticks.length - 1] < top) ticks.push(ticks[ticks.length - 1] + step)
  return ticks.map((t) => Number(t.toPrecision(12)))
}

/** Counts of points per level. */
export function levelCounts(
  levels: ReadonlyArray<Level | null>
): Record<Level, number> {
  const counts: Record<Level, number> = { ok: 0, warn: 0, crit: 0 }
  for (const level of levels) if (level) counts[level] += 1
  return counts
}

/**
 * The chart's text equivalent (its figcaption): "CPU, 30 points: latest 42 %,
 * range 3 %–97 %; 2 at warning, 1 critical."
 */
export function thresholdSummary(
  name: string,
  values: ReadonlyArray<number | null>,
  levels: ReadonlyArray<Level | null>,
  fmt: (v: number) => string
): string {
  const known = values.filter(finite)
  if (!known.length) return `${name}: no values.`
  let min = known[0]
  let max = known[0]
  for (const v of known) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const latest = known[known.length - 1]
  const counts = levelCounts(levels)
  const flagged = [
    counts.warn ? `${counts.warn} at warning` : null,
    counts.crit ? `${counts.crit} critical` : null,
  ].filter(Boolean)
  return `${name}, ${known.length} ${known.length === 1 ? "point" : "points"}: latest ${fmt(latest)}, range ${fmt(min)}–${fmt(max)}; ${
    flagged.length ? flagged.join(", ") : "all normal"
  }.`
}
