import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SEED_FRESH_MS, useLive } from "@/hooks/use-live"
import { ApiError, describeError, OUTCOME_UNKNOWN, request } from "@/lib/api"

/** Seed freshness, outcome-unknown writes, the proxy body buffer and stat cells. */

/** The ApiError `p` rejects with. */
const failure = (p: Promise<unknown>): Promise<ApiError> =>
  p.then(
    () => {
      throw new Error("expected a failure")
    },
    (e: ApiError) => e
  )

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("a seed is fresh only when just read", () => {
  it("an old seed (back/forward) is read again at once, shown with its age", async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetcher = async () => {
      calls++
      return "fresh"
    }
    const readAt = Date.now() - 10 * 60_000
    const { result } = renderHook(() =>
      useLive(fetcher, { every: 15_000, initial: "seed", initialAt: readAt })
    )
    expect(result.current.updatedAt).toBe(readAt)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(1)
    expect(result.current.data).toBe("fresh")
  })
  it("a seed without its read time is read at once too", async () => {
    vi.useFakeTimers()
    let calls = 0
    renderHook(() =>
      useLive(
        async () => {
          calls++
          return 1
        },
        { every: 15_000, initial: 0 }
      )
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(1)
  })
  it("a seed from a server clock ahead of the browser is not trusted as fresh", async () => {
    vi.useFakeTimers()
    let calls = 0
    const ahead = Date.now() + 60_000
    const { result } = renderHook(() =>
      useLive(
        async () => {
          calls++
          return 1
        },
        { every: 15_000, initial: 0, initialAt: ahead }
      )
    )
    // never shown as read in the future
    expect(result.current.updatedAt).toBeLessThanOrEqual(Date.now())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(1)
  })
  it("a seed read just now still waits an interval", async () => {
    vi.useFakeTimers()
    let calls = 0
    renderHook(() =>
      useLive(
        async () => {
          calls++
          return 1
        },
        { every: 15_000, initial: 0, initialAt: Date.now() - SEED_FRESH_MS / 2 }
      )
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(calls).toBe(0)
  })
})

describe("a write that got no answer has an unknown outcome", () => {
  it("a proxy 504 on a POST is outcomeUnknown, on a GET it is not", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { detail: "The backend did not answer in time." },
          { status: 504 }
        )
      )
    )
    const post = await failure(request("/x", { method: "POST", body: "{}" }))
    expect(post).toBeInstanceOf(ApiError)
    expect(post.outcomeUnknown).toBe(true)
    expect(describeError(post)).toBe(OUTCOME_UNKNOWN)
    const get = await failure(request("/x"))
    expect(get.outcomeUnknown).toBe(false)
  })
  it("a network failure on a DELETE is outcomeUnknown; a 409 is not", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network")
      })
    )
    const del = await failure(request("/x", { method: "DELETE" }))
    expect(del.status).toBe(0)
    expect(del.outcomeUnknown).toBe(true)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ detail: "busy" }, { status: 409 }))
    )
    const busy = await failure(request("/x", { method: "POST" }))
    expect(busy.outcomeUnknown).toBe(false)
    expect(describeError(busy)).toBe("busy")
  })
  it("ConfirmDialog refuses a second try after an unknown outcome", async () => {
    const onConfirm = vi.fn(async () => {
      throw new ApiError(504, OUTCOME_UNKNOWN, undefined, true)
    })
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Remove node a?"
        description="Gone."
        action="Remove node"
        onConfirm={onConfirm}
      />
    )
    const button = await screen.findByRole("button", { name: "Remove node" })
    fireEvent.click(button)
    await screen.findByText(OUTCOME_UNKNOWN)
    expect(button.getAttribute("aria-disabled")).toBe("true")
    fireEvent.click(button)
    await new Promise((r) => setTimeout(r, 20))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})

describe("Next's proxy body buffer stays above the /api limit", () => {
  it("next.config.ts sets proxyClientMaxBodySize over the route's MAX_BODY_BYTES", async () => {
    const { readFileSync } = await import("node:fs")
    const config = readFileSync("next.config.ts", "utf8")
    const route = readFileSync("app/api/[...path]/route.ts", "utf8")
    const buffer = /proxyClientMaxBodySize:\s*"(\d+)mb"/.exec(config)
    const limit = /MAX_BODY_BYTES = (\d+) \* 1024 \* 1024/.exec(route)
    expect(buffer && limit).toBeTruthy()
    expect(Number(buffer![1])).toBeGreaterThan(Number(limit![1]))
  })
})

describe("a stat's value stays inside its cell", () => {
  it("the cell can shrink and the value, a <Time> too, may wrap", async () => {
    const { Stat } = await import("@/components/kit/stat")
    const { Time } = await import("@/components/kit/time")
    const { container } = render(
      <Stat
        label="Issuing CA until"
        value={<Time iso="2031-11-21T09:30:00Z" mode="day" />}
      />
    )
    const cell = container.firstElementChild as HTMLElement
    expect(cell.className).toContain("min-w-0")
    const value = cell.children[1] as HTMLElement
    expect(value.className).toContain("[&_time]:whitespace-normal")
    expect(value.querySelector("time")).not.toBeNull()
  })
})
