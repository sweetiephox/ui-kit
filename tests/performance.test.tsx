import { act, render, renderHook, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Freshness } from "@/components/kit/freshness"
import { usePoll } from "@/hooks/use-poll"
import { packageRemovals } from "../bin/kit-lib.mjs"

/** Performance: polling back-off, Freshness ticks, removed packages. */

const setVisibility = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  })
  document.dispatchEvent(new Event("visibilitychange"))
}

afterEach(() => {
  vi.useRealTimers()
  setVisibility("visible")
})

describe("usePoll backs off after failures", () => {
  it("waits 1, 2, 4, then 8 intervals; an answer resets it", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-21T12:00:00Z"))
    const at: number[] = []
    let fail = true
    const start = Date.now()
    const fetcher = async () => {
      at.push(Math.round((Date.now() - start) / 1000))
      if (fail) throw new Error("down")
      return "ok"
    }
    renderHook(() => usePoll(fetcher, { key: "k", every: 1000 }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_500)
    })
    // Mount, then gaps of 1, 2, 4, 8, 8 seconds.
    expect(at.slice(0, 6)).toEqual([0, 1, 3, 7, 15, 23])
    fail = false
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    const n = at.length
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000)
    })
    expect(at.length - n).toBe(3)
  })

  it("coming back to the tab polls at once, backoff or not", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-21T12:00:00Z"))
    let calls = 0
    const fetcher = async () => {
      calls++
      throw new Error("down")
    }
    renderHook(() => usePoll(fetcher, { key: "k", every: 1000 }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500)
    })
    const before = calls
    await act(async () => {
      setVisibility("hidden")
      setVisibility("visible")
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(calls).toBe(before + 1)
  })
})

describe("Freshness ticks only when it shows", () => {
  it("doesn't re-render in a hidden tab, and catches up when shown", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-21T12:00:00Z"))
    render(<Freshness updatedAt={Date.now()} onRefresh={() => {}} />)
    expect(screen.getByText("updated 0s ago")).toBeInTheDocument()
    await act(async () => {
      setVisibility("hidden")
      await vi.advanceTimersByTimeAsync(5_000)
    })
    expect(screen.getByText("updated 0s ago")).toBeInTheDocument()
    await act(async () => {
      setVisibility("visible")
    })
    expect(screen.getByText("updated 5s ago")).toBeInTheDocument()
  })

  it("past a minute it changes once a minute, and still turns stale on time", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-21T12:00:00Z"))
    const updatedAt = Date.now()
    render(
      <Freshness updatedAt={updatedAt} onRefresh={() => {}} staleAfter={90} />
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(89_000)
    })
    const line = screen.getByText("updated 1m ago")
    expect(line.className).not.toContain("text-warn-fg")
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000)
    })
    expect(screen.getByText("updated 1m ago").className).toContain(
      "text-warn-fg"
    )
  })
})

describe("manifest packages.remove", () => {
  it("accepts plain names and refuses anything else", () => {
    expect(
      packageRemovals({ packages: { remove: ["shadcn", "@a/b"] } })
    ).toEqual(["shadcn", "@a/b"])
    expect(() =>
      packageRemovals({ packages: { remove: ["x; rm -rf /"] } })
    ).toThrow(/invalid package name/)
    expect(() => packageRemovals({ packages: { remove: "shadcn" } })).toThrow(
      /not a list/
    )
  })
})
