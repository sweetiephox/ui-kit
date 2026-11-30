/**
 * Schedule and calendar-day fixes: stepped day fields (cron), explicit fires
 * with UTC offsets, strict YYYY-MM-DD days in the picker and the schedule.
 */
import { describe, expect, it } from "vitest"

import { dayParts, formatDay, parseDay } from "@/components/kit/date-field-days"
import { cronOnDay, expandDay, isDay, parseCron, weekOf } from "@/lib/schedule"

describe("stepped day fields", () => {
  it("*/2 day-of-month fires on odd days only", () => {
    const cron = parseCron("0 0 */2 * *")!
    expect(cronOnDay(cron, "2026-11-01")).toBe(true)
    expect(cronOnDay(cron, "2026-11-02")).toBe(false)
    expect(cronOnDay(cron, "2026-11-03")).toBe(true)
    expect(
      expandDay([{ id: "a", label: "a", cron: "0 0 */2 * *" }], "2026-11-02")
    ).toEqual([])
  })

  it("*/2 weekday fires on Sun, Tue, Thu, Sat only", () => {
    const cron = parseCron("0 6 * * */2")!
    // 2026-11-01 is a Sunday.
    const days = ["01", "02", "03", "04", "05", "06", "07"].map((d) =>
      cronOnDay(cron, `2026-11-${d}`)
    )
    expect(days).toEqual([true, false, true, false, true, false, true])
  })

  it("a stepped field with a restricted other field must match both", () => {
    // Vixie cron: a `*`-started field ANDs with the other one.
    const cron = parseCron("0 0 */2 * 1")!
    expect(cronOnDay(cron, "2026-11-02")).toBe(false) // Monday, even day
    expect(cronOnDay(cron, "2026-11-09")).toBe(true) // Monday, odd day
    expect(cronOnDay(cron, "2026-11-03")).toBe(false) // odd, Tuesday
  })

  it("plain * fields and two restricted fields keep their meaning", () => {
    expect(cronOnDay(parseCron("0 0 * * *")!, "2026-11-02")).toBe(true)
    const or = parseCron("0 0 1 * 0")! // the 1st OR a Sunday
    expect(cronOnDay(or, "2026-12-01")).toBe(true)
    expect(cronOnDay(or, "2026-11-22")).toBe(true)
    expect(cronOnDay(or, "2026-11-23")).toBe(false)
  })

  it("the week grid draws no run on a skipped day", () => {
    const week = weekOf(
      [{ id: "a", label: "a", cron: "0 3 */2 * *" }],
      "2026-11-01",
      4
    )
    expect(week.map((d) => d.fires)).toEqual([1, 0, 1, 0])
  })
})

describe("explicit fires with offsets", () => {
  const item = (at: string) => ({ id: "x", label: "x", at: [at] })

  it("lands on its UTC day after midnight", () => {
    const at = "2026-11-01T23:30:00-02:00"
    expect(expandDay([item(at)], "2026-11-01")).toEqual([])
    expect(expandDay([item(at)], "2026-11-02")).toEqual([
      { itemId: "x", at: "2026-11-02T01:30:00Z", weight: 1 },
    ])
  })

  it("lands on its UTC day before midnight", () => {
    const at = "2026-11-02T00:30:00+02:00"
    expect(expandDay([item(at)], "2026-11-02")).toEqual([])
    expect(expandDay([item(at)], "2026-11-01")).toEqual([
      { itemId: "x", at: "2026-11-01T22:30:00Z", weight: 1 },
    ])
  })

  it("dedupes the same instant written two ways, skips an invalid one", () => {
    const fires = expandDay(
      [
        {
          id: "x",
          label: "x",
          at: ["2026-11-02T01:30:00Z", "2026-11-01T23:30:00-02:00", "nope"],
        },
      ],
      "2026-11-02"
    )
    expect(fires).toEqual([
      { itemId: "x", at: "2026-11-02T01:30:00Z", weight: 1 },
    ])
  })
})

describe("strict calendar days", () => {
  it("refuses days the calendar lacks and trailing text", () => {
    expect(dayParts("2026-02-28")).toEqual([2026, 2, 28])
    expect(dayParts("2028-02-29")).toEqual([2028, 2, 29])
    for (const bad of [
      "2026-02-29",
      "2026-02-31",
      "2026-04-31",
      "2026-13-01",
      "2026-00-10",
      "2026-11-00",
      "2026-11-03junk",
      "2026-11-03T10:00:00Z",
      "26-11-03",
      "",
    ])
      expect(dayParts(bad), bad).toBeNull()
  })

  it("the picker parses no impossible day, and round-trips real ones", () => {
    expect(parseDay("2026-02-31")).toBeUndefined()
    expect(parseDay("2026-11-03x")).toBeUndefined()
    expect(parseDay(null)).toBeUndefined()
    const day = parseDay("2026-11-03")!
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([
      2026, 10, 3,
    ])
    expect(day.getHours()).toBe(0) // a local-midnight Date, as the calendar wants
    expect(formatDay(day)).toBe("2026-11-03")
    expect(formatDay(parseDay("0099-12-31")!)).toBe("0099-12-31")
  })

  it("the schedule validator agrees", () => {
    expect(isDay("2026-11-03")).toBe(true)
    expect(isDay("2026-02-31")).toBe(false)
    expect(isDay("2026-11-03 ")).toBe(false)
  })
})
