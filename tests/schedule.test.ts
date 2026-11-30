import { describe, expect, it } from "vitest"

import { barScale } from "@/components/kit/bar-list"
import { stripSummary } from "@/components/kit/day-strip"
import {
  axisTicks,
  binFires,
  clock,
  cronMinutes,
  cronOnDay,
  dayLabel,
  describeCron,
  expandDay,
  heatStep,
  hourRange,
  layoutMarks,
  moveCell,
  parseCron,
  periodDays,
  shiftDay,
  weekOf,
  WHOLE_DAY,
  worstTone,
  type Fire,
} from "@/lib/schedule"

const fire = (at: string, extra: Partial<Fire> = {}): Fire => ({
  itemId: "a",
  at,
  weight: 1,
  ...extra,
})

describe("parseCron", () => {
  it("reads lists, ranges, steps and names", () => {
    const cron = parseCron("5,35 */6 * jan-mar mon-fri")!
    expect([...cron.minutes]).toEqual([5, 35])
    expect([...cron.hours]).toEqual([0, 6, 12, 18])
    expect([...cron.months]).toEqual([1, 2, 3])
    expect([...cron.weekdays]).toEqual([1, 2, 3, 4, 5])
  })
  it("reads n/step as from n to the end", () => {
    expect([...parseCron("5/20 * * * *")!.minutes]).toEqual([5, 25, 45])
  })
  it("treats 7 as Sunday and expands macros", () => {
    expect([...parseCron("0 0 * * 7")!.weekdays]).toEqual([0])
    expect(parseCron("@daily")).not.toBeNull()
  })
  it("rejects what it cannot read", () => {
    expect(parseCron("* * * *")).toBeNull()
    expect(parseCron("60 * * * *")).toBeNull()
    expect(parseCron("*/0 * * * *")).toBeNull()
    expect(parseCron("5-1 * * * *")).toBeNull()
    expect(parseCron("x * * * *")).toBeNull()
  })
})

describe("cron days", () => {
  // 2026-11-16 is a Monday.
  it("matches weekdays", () => {
    const cron = parseCron("0 9 * * 1-5")!
    expect(cronOnDay(cron, "2026-11-16")).toBe(true)
    expect(cronOnDay(cron, "2026-11-21")).toBe(false)
  })
  it("ORs day-of-month and weekday when both are restricted", () => {
    const cron = parseCron("0 0 1 * 0")!
    expect(cronOnDay(cron, "2026-12-01")).toBe(true) // the 1st, a Tuesday
    expect(cronOnDay(cron, "2026-11-22")).toBe(true) // a Sunday
    expect(cronOnDay(cron, "2026-11-23")).toBe(false)
  })
  it("lists the day's minutes in order", () => {
    expect(cronMinutes(parseCron("30 */8 * * *")!, "2026-11-16")).toEqual([
      30,
      8 * 60 + 30,
      16 * 60 + 30,
    ])
  })
})

describe("describeCron", () => {
  it.each([
    ["*/5 * * * *", "every 5 min"],
    ["15 * * * *", "hourly at :15"],
    ["0 */6 * * *", "every 6 h at :00"],
    ["45 21 * * *", "daily 21:45"],
    ["0 9 * * 1-5", "weekdays 09:00"],
    ["0 9 * * 1", "Mon 09:00"],
    ["0 3 1 * *", "monthly on the 1 03:00"],
    ["0 9 1-7 * 1", "0 9 1-7 * 1"],
    ["nonsense", "nonsense"],
  ])("%s → %s", (expr, words) => expect(describeCron(expr)).toBe(words))
})

describe("expandDay", () => {
  it("merges cron and explicit fires, drops other days and duplicates", () => {
    const fires = expandDay(
      [
        { id: "b", label: "B", cron: "0 12 * * *", weight: 3 },
        {
          id: "a",
          label: "A",
          cron: "0 12 * * *",
          at: [
            "2026-11-16T12:00:00Z",
            "2026-11-16T06:30:00.000Z",
            "2026-11-17T01:00:00Z",
          ],
        },
      ],
      "2026-11-16"
    )
    expect(fires.map((f) => `${f.itemId}@${f.at}/${f.weight}`)).toEqual([
      "a@2026-11-16T06:30:00Z/1",
      "a@2026-11-16T12:00:00Z/1",
      "b@2026-11-16T12:00:00Z/3",
    ])
  })
})

describe("weekOf", () => {
  it("counts fires and weight per hour", () => {
    const week = weekOf(
      [{ id: "x", label: "X", cron: "*/20 9 * * 1", weight: 2 }],
      "2026-11-16",
      2
    )
    expect(week.map((d) => d.date)).toEqual(["2026-11-16", "2026-11-17"])
    expect(week[0].hours[9]).toEqual({ fires: 3, weight: 6 })
    expect(week[0]).toMatchObject({ fires: 3, weight: 6 })
    expect(week[1].fires).toBe(0)
  })
})

describe("axis", () => {
  it("clock clamps and pads", () => {
    expect(clock(0)).toBe("00:00")
    expect(clock(1305.9)).toBe("21:45")
    expect(clock(2000)).toBe("24:00")
  })
  it("hourRange falls back to the whole day", () => {
    expect(hourRange(3)).toEqual({ start: 180, end: 240 })
    expect(hourRange(24)).toBe(WHOLE_DAY)
    expect(hourRange(null)).toBe(WHOLE_DAY)
  })
  it("ticks hours for a day and 5 minutes for an hour", () => {
    const day = axisTicks(WHOLE_DAY)
    expect(day).toHaveLength(25)
    expect(day.filter((t) => t.major).map((t) => t.label)).toEqual([
      "00:00",
      "03:00",
      "06:00",
      "09:00",
      "12:00",
      "15:00",
      "18:00",
      "21:00",
      "24:00",
    ])
    const hour = axisTicks(hourRange(10))
    expect(hour).toHaveLength(13)
    expect(hour.filter((t) => t.major).map((t) => t.label)).toEqual([
      "10:00",
      "10:15",
      "10:30",
      "10:45",
      "11:00",
    ])
  })
})

describe("marks and bins", () => {
  it("merges close fires into one span with the worst tone", () => {
    const marks = layoutMarks(
      [
        fire("2026-11-16T10:00:00Z", { tone: "ok" }),
        fire("2026-11-16T10:05:00Z", { tone: "danger" }),
        fire("2026-11-16T18:00:00Z"),
      ],
      WHOLE_DAY
    )
    expect(marks).toHaveLength(2)
    expect(marks[0]).toMatchObject({ minute: 600, until: 605, tone: "danger" })
    expect(marks[0].width).toBeGreaterThan(0)
    expect(marks[1]).toMatchObject({ minute: 1080, width: 0, tone: null })
  })
  it("keeps fires apart on an hour axis", () => {
    const marks = layoutMarks(
      [
        fire("2026-11-16T10:00:00Z"),
        fire("2026-11-16T10:05:00Z"),
        fire("2026-11-16T11:00:00Z"),
      ],
      hourRange(10)
    )
    expect(marks.map((m) => m.minute)).toEqual([600, 605])
  })
  it("bins weight across the range, empty bins included", () => {
    const bins = binFires(
      [
        fire("2026-11-16T00:10:00Z", { weight: 4 }),
        fire("2026-11-16T00:50:00Z"),
      ],
      { start: 0, end: 60 },
      15
    )
    expect(bins.map((b) => b.weight)).toEqual([4, 0, 0, 1])
  })
  it("worstTone ranks danger over warn over info over ok", () => {
    expect(worstTone([{ tone: "ok" }, { tone: "info" }])).toBe("info")
    expect(worstTone([{ tone: "warn" }, { tone: "danger" }])).toBe("danger")
    expect(worstTone([{}])).toBeNull()
  })
})

describe("grid helpers", () => {
  it("heatStep is square-root, at least 1 above zero", () => {
    expect(heatStep(0, 10)).toBe(0)
    expect(heatStep(1, 100)).toBe(1)
    expect(heatStep(25, 100)).toBe(3)
    expect(heatStep(100, 100)).toBe(5)
    expect(heatStep(500, 100)).toBe(5)
  })
  it("moveCell clamps at the edges", () => {
    expect(moveCell({ row: 0, col: 0 }, "ArrowUp", 7, 24)).toEqual({
      row: 0,
      col: 0,
    })
    expect(moveCell({ row: 2, col: 5 }, "End", 7, 24)).toEqual({
      row: 2,
      col: 23,
    })
    expect(moveCell({ row: 2, col: 5 }, "x", 7, 24)).toEqual({ row: 2, col: 5 })
  })
  it("days shift, label and list", () => {
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01")
    expect(dayLabel("2026-11-03")).toBe("Tue 3 Nov")
    expect(periodDays("2026-11-29", "2026-12-02T10:00:00Z")).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ])
    expect(periodDays("2026-12-02", "2026-11-29")).toEqual([])
  })
})

describe("day strip and bar list", () => {
  it("summarises worst first, then the gaps", () => {
    expect(
      stripSummary(
        [
          { day: "2026-11-01", tone: "ok", label: "Passed" },
          { day: "2026-11-02", tone: "danger", label: "Failed" },
          { day: "2026-11-03", tone: "ok", label: "Passed" },
        ],
        5
      )
    ).toBe("5 days: 1 failed, 2 passed, 2 no data")
  })
  it("barScale clamps and keeps a sliver for tiny shares", () => {
    expect(barScale(0)).toBe(0)
    expect(barScale(Number.NaN)).toBe(0)
    expect(barScale(0.001)).toBe(0.02)
    expect(barScale(0.5)).toBe(0.5)
    expect(barScale(3)).toBe(1)
  })
})
