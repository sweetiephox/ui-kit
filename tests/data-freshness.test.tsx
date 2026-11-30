import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { useLive } from "@/hooks/use-live"
import { usePoll } from "@/hooks/use-poll"
import { capped } from "@/lib/body-limit"
import { visibleText } from "@/lib/visible-text"

/** Visible text, the counted /api body limit and seeded pages. */

afterEach(() => {
  vi.useRealTimers()
})

describe("visibleText", () => {
  it("shows what would hide, reorder or fake text, and keeps the rest", () => {
    expect(visibleText("ok: node a")).toBe("ok: node a")
    expect(visibleText("a‮b")).toBe("a\\u202eb")
    expect(visibleText("x​y")).toBe("x\\u200by")
    expect(visibleText("؜ ﻿")).toBe("\\u061c\\u2028\\ufeff")
    expect(visibleText("line\nnext")).toBe("line\\x0anext")
    expect(visibleText(null)).toBe("")
    // idempotent
    const once = visibleText("a‮b\u0000")
    expect(visibleText(once)).toBe(once)
  })
})

async function drain(s: ReadableStream<Uint8Array>): Promise<number> {
  const r = s.getReader()
  let n = 0
  for (;;) {
    const { done, value } = await r.read()
    if (done) return n
    n += value.byteLength
  }
}

const stream = (chunks: number[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const n of chunks) c.enqueue(new Uint8Array(n))
      c.close()
    },
  })

describe("the /api body limit counts what streams", () => {
  it("passes a body within the limit", async () => {
    const b = capped(stream([4, 4]), 10)
    expect(await drain(b.body)).toBe(8)
    expect(b.tooLarge()).toBe(false)
  })
  it("cuts a body past the limit, whatever Content-Length said", async () => {
    const b = capped(stream([6, 6, 6]), 10)
    await expect(drain(b.body)).rejects.toThrow("too large")
    expect(b.tooLarge()).toBe(true)
  })
})

describe("a seeded page reads once on load", () => {
  it("useLive with a seed waits an interval for its first read", async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetcher = async () => {
      calls++
      return "fresh"
    }
    const { result } = renderHook(() =>
      useLive(fetcher, { every: 1000, initial: "seed", initialAt: Date.now() })
    )
    expect(result.current.data).toBe("seed")
    expect(result.current.loading).toBe(false)
    expect(result.current.updatedAt).not.toBeNull()
    expect(calls).toBe(0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100)
    })
    expect(calls).toBe(1)
    expect(result.current.data).toBe("fresh")
  })
  it("without a seed, or with a new key, it reads at once", async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetcher = async () => {
      calls++
      return 1
    }
    const { rerender } = renderHook(
      ({ k }) => usePoll(fetcher, { every: 1000, key: k, delayFirst: true }),
      { initialProps: { k: "a" } }
    )
    expect(calls).toBe(0)
    rerender({ k: "b" })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(1)
    renderHook(() => usePoll(fetcher, { every: 1000 }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(2)
  })
})
