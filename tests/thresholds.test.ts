import { describe, expect, it } from "vitest"

import {
  bandsPresent,
  chartTop,
  levelOf,
  niceTicks,
  thresholdSummary,
  zones,
} from "@/lib/thresholds"

const LIMITS = { crit_above: 95, warn_above: 80, warn_below: 10, crit_below: 5 }

describe("levelOf", () => {
  it("is strict at each limit", () => {
    expect(levelOf(80, LIMITS)).toBe("ok")
    expect(levelOf(80.1, LIMITS)).toBe("warn")
    expect(levelOf(96, LIMITS)).toBe("crit")
    expect(levelOf(10, LIMITS)).toBe("ok")
    expect(levelOf(9, LIMITS)).toBe("warn")
    expect(levelOf(4, LIMITS)).toBe("crit")
  })
  it("is null without a value, ok without limits", () => {
    expect(levelOf(null, LIMITS)).toBeNull()
    expect(levelOf(Number.NaN, LIMITS)).toBeNull()
    expect(levelOf(3, null)).toBe("ok")
  })
})

describe("zones", () => {
  it("draws all four bands between bottom and top", () => {
    expect(zones(LIMITS, 120)).toEqual([
      { from: 95, to: 120, level: "crit" },
      { from: 80, to: 95, level: "warn" },
      { from: 5, to: 10, level: "warn" },
      { from: 0, to: 5, level: "crit" },
    ])
  })
  it("runs a warn band to the edge when its crit limit is missing", () => {
    expect(zones({ warn_above: 50 }, 100)).toEqual([
      { from: 50, to: 100, level: "warn" },
    ])
    expect(zones({ warn_below: 20 }, 100)).toEqual([
      { from: 0, to: 20, level: "warn" },
    ])
  })
  it("clamps to the plot and drops empty zones", () => {
    // crit above the top: off the plot; warn runs up to the top only.
    expect(zones({ warn_above: 80, crit_above: 300 }, 100)).toEqual([
      { from: 80, to: 100, level: "warn" },
    ])
    // warn past crit (a misconfiguration): only the critical zone.
    expect(zones({ warn_above: 90, crit_above: 70 }, 100)).toEqual([
      { from: 70, to: 100, level: "crit" },
    ])
    expect(zones(null, 100)).toEqual([])
    expect(zones(LIMITS, 0)).toEqual([])
  })
  it("respects a negative bottom", () => {
    expect(zones({ crit_below: -5 }, 10, -20)).toEqual([
      { from: -20, to: -5, level: "crit" },
    ])
  })
})

describe("bandsPresent", () => {
  it("lists bands any set has, in reading order", () => {
    expect(
      bandsPresent([
        { warn_below: 1 },
        null,
        { crit_above: 9, warn_above: null },
      ])
    ).toEqual(["crit_above", "warn_below"])
  })
})

describe("chartTop", () => {
  it("adds 8% head room over values and limits", () => {
    expect(chartTop([10, 50], [{ warn_above: 60 }])).toBeCloseTo(64.8)
  })
  it("ignores an above limit far over the data", () => {
    expect(chartTop([10], [{ crit_above: 1000 }])).toBeCloseTo(10.8)
  })
  it("is 1 with nothing to show", () => {
    expect(chartTop([null], [])).toBe(1)
  })
})

describe("niceTicks", () => {
  it("steps by round numbers up to at least top", () => {
    expect(niceTicks(64.8)).toEqual([0, 20, 40, 60, 80])
    expect(niceTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1])
    expect(niceTicks(0)).toEqual([0, 1])
  })
})

describe("thresholdSummary", () => {
  it("says latest, range and flagged counts", () => {
    expect(
      thresholdSummary(
        "Load",
        [3, null, 97, 42],
        ["ok", null, "crit", "warn"],
        String
      )
    ).toBe("Load, 3 points: latest 42, range 3–97; 1 at warning, 1 critical.")
    expect(thresholdSummary("Load", [1], ["ok"], String)).toBe(
      "Load, 1 point: latest 1, range 1–1; all normal."
    )
    expect(thresholdSummary("Load", [null], [null], String)).toBe(
      "Load: no values."
    )
  })
})
