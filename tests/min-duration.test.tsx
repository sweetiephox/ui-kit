import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useMinDuration } from "@/hooks/use-min-duration"
import { usePoll } from "@/hooks/use-poll"
import { MIN_LOADING_MS, remainingMs } from "@/lib/min-duration"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("loading animations play at least half a second", () => {
  it("remainingMs counts from when the indicator appeared", () => {
    expect(MIN_LOADING_MS).toBe(500)
    expect(remainingMs(null, 1000)).toBe(0)
    expect(remainingMs(1000, 1100)).toBe(400)
    expect(remainingMs(1000, 1700)).toBe(0)
  })

  it("useMinDuration holds a short busy flag for the rest of the minimum", () => {
    const { result, rerender } = renderHook(({ on }) => useMinDuration(on), {
      initialProps: { on: false },
    })
    expect(result.current).toBe(false)
    rerender({ on: true })
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(80))
    rerender({ on: false })
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(400))
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(30))
    expect(result.current).toBe(false)
  })

  it("useMinDuration lets a long one end at once", () => {
    const { result, rerender } = renderHook(({ on }) => useMinDuration(on), {
      initialProps: { on: true },
    })
    act(() => vi.advanceTimersByTime(900))
    rerender({ on: false })
    expect(result.current).toBe(false)
  })

  it("usePoll keeps the skeleton until the minimum, even for a fast answer", async () => {
    const { result } = renderHook(() => usePoll(() => Promise.resolve("data")))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(result.current.initial).toBe(true)
    expect(result.current.data).toBeUndefined()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(result.current.data).toBe("data")
    expect(result.current.initial).toBe(false)
  })

  it("usePoll doesn't hold a refresh whose indicator never showed", async () => {
    let n = 0
    const { result } = renderHook(() => usePoll(() => Promise.resolve(++n)))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600)
    })
    expect(result.current.data).toBe(1)
    act(() => result.current.reload())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20)
    })
    expect(result.current.data).toBe(2)
    expect(result.current.loading).toBe(false)
  })
})
