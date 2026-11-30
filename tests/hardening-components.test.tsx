import { renderToString } from "react-dom/server"
import { act, render, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ChartContainer } from "@/components/ui/chart"
import { KeyValueGrid, orderedKeys } from "@/components/kit/key-value-grid"
import { usePoll } from "@/hooks/use-poll"

describe("ChartStyle", () => {
  it("drops a series key or colour that could break out of the <style>", () => {
    const evil = "a: red;}</style><img src=x onerror=alert(1)><style>"
    const html = renderToString(
      <ChartContainer
        config={{
          [evil]: { label: "x", color: "red" },
          ok: { label: "ok", color: "var(--chart-1)" },
          bad: { label: "b", color: "red;}</style><img src=x>" },
        }}
      >
        <svg />
      </ChartContainer>
    )
    expect(html).not.toContain("<img")
    expect(html).not.toContain("onerror")
    expect(html).toContain("--color-ok: var(--chart-1);")
    expect(html).not.toContain("--color-bad")
  })
})

describe("KeyValueGrid", () => {
  it("renders keys named like Object's methods", () => {
    const values = { constructor: "x", toString: ["a"], hasOwnProperty: 1 }
    expect(() => render(<KeyValueGrid values={values} inline />)).not.toThrow()
    expect(() => render(<KeyValueGrid values={values} />)).not.toThrow()
    expect(orderedKeys({ a: 1 }, ["toString", "a"])).toEqual(["a"])
  })
})

describe("usePoll", () => {
  afterEach(() => vi.useRealTimers())

  it("lets a slow answer land instead of aborting it every tick", async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetcher = (signal: AbortSignal) =>
      new Promise<string>((resolve, reject) => {
        calls++
        const t = setTimeout(() => resolve(`answer ${calls}`), 1500)
        signal.addEventListener("abort", () => {
          clearTimeout(t)
          reject(new DOMException("aborted", "AbortError"))
        })
      })
    const { result } = renderHook(() =>
      usePoll(fetcher, { key: "k", every: 1000 })
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })
    expect(result.current.data).toBe("answer 1")
    expect(calls).toBe(1)
  })
})
