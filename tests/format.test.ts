import { describe, expect, it } from "vitest"

import {
  ago,
  bytes,
  compact,
  day,
  dayRange,
  decimal,
  dur,
  formatNumber,
  fullStamp,
  hhmm,
  interval,
  lag,
  money,
  num,
  percent,
  plural,
  ratio,
  slot,
  until,
  utcDay,
  withUnit,
} from "@/lib/format"

const NOW = Date.parse("2026-10-10T12:00:00Z")
const before = (seconds: number) => new Date(NOW - seconds * 1000).toISOString()

describe("format: numbers", () => {
  it("keeps unknown apart from zero", () => {
    expect(num(0)).toBe("0")
    expect(num(null)).toBe("—")
    expect(percent(0)).toBe("0.0%")
    expect(percent(undefined)).toBe("—")
    expect(dur(0)).toBe("0s")
    expect(dur(null)).toBe("—")
    expect(ago(null, NOW)).toBe("never")
  })

  it("never prints NaN, a hyphen minus or a negative zero", () => {
    expect(num(Number.NaN)).toBe("—")
    expect(compact(Number.NaN)).toBe("—")
    expect(bytes(Number.NaN)).toBe("—")
    expect(interval(Number.NaN)).toBe("—")
    expect(interval(0)).toBe("—")
    expect(decimal(-0.01)).toBe("0.0")
    expect(num(-5)).toBe("−5")
    expect(dur(Number.NEGATIVE_INFINITY)).toBe("—")
  })

  it("groups thousands the en-US way by default", () => {
    expect(num(2870)).toBe("2,870")
    expect(num(1284903)).toBe("1,284,903")
    expect(num(0.123456)).toBe("0.12")
    expect(decimal(1234.5, 2)).toBe("1,234.50")
    expect(compact(1_284_903)).toBe("1.3M")
  })

  it("takes the locale and the separator from the config", () => {
    const thin = { locale: "en-US", groupSeparator: " " }
    expect(formatNumber(2870, {}, thin)).toBe("2 870")
    expect(formatNumber(-2870, {}, thin)).toBe("−2 870")
    const de = { locale: "de-DE", groupSeparator: null }
    expect(formatNumber(1234.5, { minimumFractionDigits: 1 }, de)).toBe(
      "1.234,5"
    )
  })

  it("formats ratios, plurals and sizes", () => {
    expect(ratio(0.123)).toBe("0.12×")
    expect(plural(1, "series", "series")).toBe("1 series")
    expect(plural(3, "run")).toBe("3 runs")
    expect(bytes(512)).toBe("512\u00a0B")
    expect(bytes(1023.95)).toBe("1.0\u00a0KB")
    expect(bytes(1048570)).toBe("1.0\u00a0MB")
    expect(bytes(73400320)).toBe("70.0\u00a0MB")
    expect(bytes(-2048)).toBe("−2.0\u00a0KB")
  })

  it("keeps a number and its unit together, and money to two places", () => {
    expect(withUnit(111, "ms")).toBe("111\u00a0ms")
    expect(withUnit(2000, "Mbit/s")).toBe("2,000\u00a0Mbit/s")
    expect(withUnit(null, "ms")).toBe("—")
    expect(money(1240.5)).toBe("€1,240.50")
    expect(money(310)).toBe("€310.00")
    expect(money(undefined)).toBe("—")
  })
})

describe("format: durations", () => {
  it("two units at most, the second zero-padded", () => {
    expect(dur(9)).toBe("9s")
    expect(dur(252)).toBe("4m 12s")
    expect(dur(4020)).toBe("1h 07m")
    expect(dur(2 * 86400 + 3 * 3600)).toBe("2d 03h")
    expect(lag(0)).toBe("+0m")
    expect(lag(-12)).toBe("−12m")
    expect(lag(65)).toBe("+1h 05m")
    expect(interval(21600)).toBe("6h")
    expect(interval(90)).toBe("90s")
  })
})

describe("format: time", () => {
  it("is UTC and relative to the given now, not the browser clock", () => {
    const now = "2026-11-03T12:00:00Z"
    expect(slot("2026-11-03T09:05:00Z", now)).toBe("3 Nov 09:05")
    expect(slot("2025-12-31T23:00:00Z", now)).toBe("31 Dec 2025 23:00")
    expect(day("2026-11-03T09:05:00Z", now)).toBe("3 Nov")
    expect(hhmm("2026-11-03T09:05:00Z")).toBe("09:05")
    expect(utcDay("2026-11-03T23:59:00Z")).toBe("2026-11-03")
    expect(dayRange("2026-10-18T00:00:00Z", "2026-11-16T00:00:00Z", now)).toBe(
      "18 Oct–16 Nov"
    )
    expect(ago("2026-11-03T11:56:00Z", now)).toBe("4m ago")
    expect(ago("2026-11-03T14:00:00Z", now)).toBe("in 2h")
  })

  it("relative and absolute forms against a fixed clock", () => {
    expect(ago(before(312), NOW)).toBe("5m ago")
    expect(ago(before(2), NOW)).toBe("just now")
    expect(until(before(-250), NOW)).toBe("in 4m")
    expect(until(before(-10), NOW)).toBe("in under a minute")
    expect(until(before(5), NOW)).toBe("due")
    expect(fullStamp("2026-10-10T12:00:00Z")).toBe("2026-10-10 12:00:00Z")
    expect(fullStamp("2026-10-10T12:00:00Z", "minute")).toBe(
      "2026-10-10 12:00Z"
    )
    expect(fullStamp("not a date")).toBe("—")
  })
})
