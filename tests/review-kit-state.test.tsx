/**
 * Review fixes outside the list kit: the `/` key on narrow screens (10),
 * Freshness hydration (14), a broken success body on a write (16), the
 * time-series axis (13), polling backoff (19), the day strip summary (35),
 * a time typed before the day (36), the browser chrome colour (37) and the
 * confirm dialog on a short screen (8).
 */
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { useState } from "react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { DateTimeField } from "@/components/kit/date-field"
import { DayStrip, stripSummary, visibleDays } from "@/components/kit/day-strip"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { SearchInput } from "@/components/kit/search-input"
import { applyThemeColor, ThemeColor } from "@/components/kit/theme-color"
import { ThemeProvider } from "@/components/theme-provider"
import { timedPoints, timeTicks } from "@/components/kit/time-series"
import { usePoll } from "@/hooks/use-poll"
import { ApiError, OUTCOME_UNKNOWN, request } from "@/lib/api"
import { slashSearchTarget } from "@/lib/shortcuts"
import { THEME_COLORS, themeColorTags } from "@/lib/theme-color"

beforeAll(() => {
  Element.prototype.scrollIntoView ??= () => {}
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }) as unknown as MediaQueryList
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// ── 10: `/` on a narrow screen ────────────────────────────────────────────

function NarrowFilters({ narrow }: { narrow: boolean }) {
  return (
    <>
      <h1 tabIndex={-1}>Nodes</h1>
      {/* The desktop row is CSS-hidden below md; jsdom has no Tailwind, so
          the test hides it the same way, inline. */}
      <style>{narrow ? "[data-slot=filter-row]{display:none}" : ""}</style>
      <FilterBar active={0} onClear={() => {}}>
        <FilterField id="q" label="Name">
          <SearchInput id="q" value="" onChange={() => {}} />
        </FilterField>
        <FilterField id="r" label="Region">
          <span>region</span>
        </FilterField>
      </FilterBar>
    </>
  )
}

describe("`/` finds a search box the reader can use (review 10)", () => {
  it("focuses the visible search box", () => {
    render(<NarrowFilters narrow={false} />)
    screen.getByRole("heading").focus()
    fireEvent.keyDown(window, { key: "/" })
    expect(document.activeElement).toBe(screen.getByRole("searchbox"))
  })

  it("a hidden desktop search doesn't take it: the phone sheet opens at its search", async () => {
    render(<NarrowFilters narrow />)
    const heading = screen.getByRole("heading")
    heading.focus()
    const hidden = screen.getByRole("searchbox", { hidden: true })
    expect(slashSearchTarget()).not.toBe(hidden)
    expect(slashSearchTarget()).toBe(
      screen.getByRole("button", { name: /^Filters/ })
    )
    const event = new KeyboardEvent("keydown", { key: "/", cancelable: true })
    act(() => {
      window.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(true)
    const dialog = await screen.findByRole("dialog", { name: "Filters" })
    const search = dialog.querySelector("input[type=search]")
    await vi.waitFor(() => expect(document.activeElement).toBe(search))
  })

  it("the Filters button opened by hand still focuses the sheet's title", async () => {
    render(<NarrowFilters narrow />)
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }))
    const dialog = await screen.findByRole("dialog", { name: "Filters" })
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        dialog.querySelector("[data-slot=sheet-title]")
      )
    )
  })

  it("no usable search box: nothing claims `/` (the palette opens)", () => {
    const { container } = render(
      <div style={{ display: "none" }}>
        <SearchInput id="q" value="" onChange={() => {}} />
      </div>
    )
    expect(slashSearchTarget()).toBeNull()
    const event = new KeyboardEvent("keydown", { key: "/", cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(container.querySelector("input")).not.toBe(document.activeElement)
  })

  it("a disabled-shortcut search box doesn't claim `/` either", () => {
    render(
      <SearchInput id="q" value="" onChange={() => {}} slashShortcut={false} />
    )
    expect(slashSearchTarget()).toBeNull()
  })
})

// ── 14: Freshness hydrates to the same text ───────────────────────────────

describe("Freshness server render (review 14)", () => {
  it("renders no clock-dependent text before hydration", () => {
    const at = Date.UTC(2026, 10, 30, 9, 7, 3)
    const html = renderToString(
      <Freshness updatedAt={at} onRefresh={() => {}} />
    )
    expect(html).not.toContain("09:07:03")
    expect(html).toContain("loading…")
    // Two mounts a second apart (server, browser) render the same markup.
    expect(
      renderToString(<Freshness updatedAt={at + 1000} onRefresh={() => {}} />)
    ).toBe(html)
  })

  it("announces the refresh time once mounted", () => {
    const at = Date.now()
    render(<Freshness updatedAt={at} onRefresh={() => {}} />)
    expect(
      screen.getByText(/^Data refreshed at \d\d:\d\d:\d\d UTC$/)
    ).toBeInTheDocument()
  })
})

// ── 16: a success status with a broken body ───────────────────────────────

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (caught) {
    if (caught instanceof ApiError) return caught
    throw caught
  }
  throw new Error("expected a failure")
}

function truncated(status = 200) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"name":"a'))
      controller.error(new TypeError("network error"))
    },
  })
  return new Response(body, {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("a write whose success body can't be read (review 16)", () => {
  it("a truncated body after 200 leaves the write outcome-unknown", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => truncated())
    )
    const error = await failure(request("/nodes/a/drain", { method: "POST" }))
    expect(error.outcomeUnknown).toBe(true)
    expect(error.status).toBe(200)
    expect(error.message).toBe(OUTCOME_UNKNOWN)
  })

  it("invalid JSON after 201 is outcome-unknown too", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 201 }))
    )
    const error = await failure(
      request("/nodes", { method: "PUT", body: "{}" })
    )
    expect(error.outcomeUnknown).toBe(true)
    expect(error.status).toBe(201)
  })

  it("a read keeps its ordinary error (it can be retried)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 200 }))
    )
    const error = await failure(request("/nodes"))
    expect(error.outcomeUnknown).toBe(false)
    expect(error.message).toMatch(/isn’t JSON/)
  })

  it("ConfirmDialog won't retry after a truncated success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => truncated())
    )
    const onConfirm = vi.fn(async () => {
      await request("/nodes/a", { method: "DELETE" })
    })
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Delete a?"
        description="Gone."
        action="Delete node"
        onConfirm={onConfirm}
      />
    )
    const button = await screen.findByRole("button", { name: "Delete node" })
    fireEvent.click(button)
    await screen.findByText(OUTCOME_UNKNOWN)
    expect(button).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(button)
    await new Promise((r) => setTimeout(r, 20))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})

// ── 8: the confirm dialog on a short screen ───────────────────────────────

describe("ConfirmDialog never outgrows the viewport (review 8)", () => {
  it("bounds the box, scrolls the middle, keeps the error and buttons out of it", async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Delete 3 nodes?"
        description={"A long list. ".repeat(80)}
        action="Delete nodes"
        typeToConfirm="delete 3 nodes"
        onConfirm={async () => {
          throw new Error("Backend said no.")
        }}
      />
    )
    const input = await screen.findByRole("textbox")
    const popup = input.closest(
      "[data-slot=alert-dialog-content]"
    ) as HTMLElement
    expect(popup.className).toMatch(/max-h-\[calc\(100dvh-2rem\)\]/)
    expect(popup.className).toContain("flex-col")
    const body = popup.querySelector("[data-slot=confirm-body]") as HTMLElement
    expect(body.className).toContain("overflow-y-auto")
    expect(body.className).toContain("min-h-0")
    expect(body.contains(input)).toBe(true)
    const footer = popup.querySelector(
      "[data-slot=alert-dialog-footer]"
    ) as HTMLElement
    expect(body.contains(footer)).toBe(false)
    expect(footer.className).toContain("shrink-0")
    // Typed confirmation, Enter, and the server's error: shown beside the
    // buttons, outside the scrolling part.
    fireEvent.change(input, { target: { value: "delete 3 nodes" } })
    fireEvent.submit(input.closest("form")!)
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Backend said no.")
    expect(body.contains(alert)).toBe(false)
    expect(
      screen.getByRole("button", { name: "Delete nodes" })
    ).not.toHaveAttribute("aria-disabled")
  })
})

// ── 13: the time-series axis ──────────────────────────────────────────────

const iso = (t: number) => new Date(t).toISOString()

describe("time-series axis (review 13)", () => {
  it("places samples by time, sorted, without unparseable ones", () => {
    const points = timedPoints([
      { at: "2026-11-30T15:07:00Z", v: 3 },
      { at: "2026-11-30T09:07:00Z", v: 1 },
      { at: "nonsense", v: 0 },
      { at: "2026-11-30T09:08:00Z", v: 2 },
    ])
    expect(points.map((p) => p.v)).toEqual([1, 2, 3])
    const t = points.map((p) => p.__time)
    // A minute, then six hours less one minute: what the axis spaces them by.
    expect(t[1] - t[0]).toBe(60_000)
    expect(t[2] - t[1]).toBe(6 * 3_600_000 - 60_000)
  })

  it("ticks don't depend on a sample landing on them", () => {
    const from = Date.parse("2026-11-30T09:07:00Z")
    const to = Date.parse("2026-11-30T15:07:00Z")
    const { ticks, label } = timeTicks(from, to, to, 6)
    expect(ticks.length).toBeGreaterThan(1)
    expect(ticks.every((t) => t > from && t < to)).toBe(true)
    expect(ticks.map(label)).toContain("12:00")
  })

  it("a short range with no round hour inside still has labels", () => {
    const from = Date.parse("2026-11-30T09:07:00Z")
    const to = Date.parse("2026-11-30T09:48:00Z")
    const { ticks, label } = timeTicks(from, to, to, 6)
    expect(ticks.length).toBeGreaterThan(0)
    expect(ticks.map(label).every((l) => /^09:\d\d$/.test(l))).toBe(true)
  })

  it("a range too short for a round tick gets one at its middle", () => {
    const from = Date.parse("2026-11-30T09:07:10Z")
    const to = Date.parse("2026-11-30T09:07:40Z")
    const { ticks } = timeTicks(from, to, to, 6)
    expect(ticks.map(iso)).toEqual(["2026-11-30T09:07:25.000Z"])
  })

  it("midnight is still a tick and reads as the day", () => {
    const from = Date.parse("2026-11-29T18:00:00Z")
    const to = Date.parse("2026-11-30T06:00:00Z")
    const { ticks, label } = timeTicks(from, to, to, 8)
    const midnight = Date.parse("2026-11-30T00:00:00Z")
    expect(ticks).toContain(midnight)
    expect(label(midnight)).not.toMatch(/:/)
  })
})

// ── 19: polling backoff ───────────────────────────────────────────────────

describe("usePoll backoff belongs to one resource (review 19)", () => {
  it("a failing resource's backoff doesn't slow the next key", async () => {
    vi.useFakeTimers()
    const calls: string[] = []
    const { rerender } = renderHook(
      ({ key }) =>
        usePoll(
          async () => {
            calls.push(key)
            if (key === "bad") throw new Error("down")
            return key
          },
          { every: 1000, key }
        ),
      { initialProps: { key: "bad" } }
    )
    // Fail several times in a row: the gaps grow to 4 intervals.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000)
    })
    expect(calls.filter((k) => k === "bad").length).toBeGreaterThanOrEqual(3)
    rerender({ key: "good" })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    const at = calls.length
    // The healthy resource polls every interval from the start.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_050)
    })
    expect(calls.slice(at)).toEqual(["good", "good", "good"])
  })

  it("success clears skipped ticks, and reload clears the failure streak", async () => {
    vi.useFakeTimers()
    let fail = true
    let calls = 0
    const { result } = renderHook(() =>
      usePoll(
        async () => {
          calls++
          if (fail) throw new Error("down")
          return calls
        },
        { every: 1000 }
      )
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(7_050)
    })
    // A reload that fails again waits one interval, not the old long gap.
    let before = calls
    await act(async () => {
      result.current.reload()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(calls).toBe(before + 1)
    before = calls
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_050)
    })
    expect(calls).toBe(before + 1)
    // Two failures again (a skip pending), then a success on reload: the
    // next tick runs on time.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    fail = false
    await act(async () => {
      result.current.reload()
      await vi.advanceTimersByTimeAsync(0)
    })
    before = calls
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_050)
    })
    expect(calls).toBe(before + 1)
  })
})

// ── 35: the day strip says what it draws ──────────────────────────────────

describe("DayStrip summary (review 35)", () => {
  const days = [
    { day: "2026-11-01", tone: "danger" as const, label: "Failed" },
    { day: "2026-11-01", tone: "ok" as const, label: "Ok" },
    { day: "2026-10-31", tone: "danger" as const, label: "Failed" },
  ]
  it("counts only the drawn days, one entry per day (the worst)", () => {
    const visible = visibleDays(days, ["2026-11-01"])
    expect([...visible.values()]).toEqual([days[0]])
    expect(stripSummary([...visible.values()], 1)).toBe("1 days: 1 failed")
  })
  it("the image's name matches its cells", () => {
    render(<DayStrip days={days} from="2026-11-01" to="2026-11-01" />)
    const img = screen.getByRole("img")
    expect(img).toHaveAccessibleName("1 days: 1 failed")
    expect(img.children).toHaveLength(1)
    expect(img.children[0]).toHaveAttribute("title", "2026-11-01: Failed")
  })
  it("empty days are the period's days with no entry", () => {
    render(
      <DayStrip days={[days[2], days[2]]} from="2026-10-31" to="2026-11-02" />
    )
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "3 days: 1 failed, 2 no data"
    )
  })
})

// ── 36: a time typed before the day ───────────────────────────────────────

function Pair({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <DateTimeField
        id="from"
        label="From (UTC)"
        value={value}
        onChange={setValue}
      />
      <output data-testid="value">{value}</output>
    </>
  )
}
async function pickDay(day: number) {
  fireEvent.click(screen.getByRole("button", { name: /From \(UTC\) day/ }))
  const cell = await screen.findByRole("button", {
    name: new RegExp(`\\b${day}(st|nd|rd|th)?\\b`),
  })
  fireEvent.click(cell)
}

describe("DateTimeField: time first, then day (review 36)", () => {
  it("keeps a valid time typed before any day and gives it to the day", async () => {
    render(<Pair />)
    const time = screen.getByRole("textbox", { name: /time, HH:MM/ })
    fireEvent.change(time, { target: { value: "14:30" } })
    fireEvent.blur(time)
    // Tab away (blur): still there, and said to be waiting for a day.
    expect(time).toHaveValue("14:30")
    expect(screen.getByText("Pick a day to go with 14:30.")).toBeVisible()
    expect(time).toHaveAccessibleDescription("Pick a day to go with 14:30.")
    await pickDay(15)
    await vi.waitFor(() =>
      expect(screen.getByTestId("value").textContent).toMatch(/T14:30$/)
    )
    expect(screen.queryByText(/Pick a day/)).toBeNull()
  })

  it("day first, then time, still works", async () => {
    render(<Pair initial="2026-11-03T00:00" />)
    const time = screen.getByRole("textbox", { name: /time, HH:MM/ })
    fireEvent.change(time, { target: { value: "09:45" } })
    expect(screen.getByTestId("value").textContent).toBe("2026-11-03T09:45")
    fireEvent.blur(time)
    expect(time).toHaveValue("09:45")
  })

  it("an empty field with no time picks the default time", async () => {
    render(<Pair />)
    await pickDay(15)
    await vi.waitFor(() =>
      expect(screen.getByTestId("value").textContent).toMatch(/T00:00$/)
    )
  })
})

// ── 37: the browser chrome follows a chosen theme ─────────────────────────

describe("theme-color follows the chosen theme (review 37)", () => {
  it("the layout's tags are per system scheme", () => {
    expect(themeColorTags()).toEqual([
      { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
      { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
    ])
  })
  it("a chosen theme sets every tag; system puts them back", () => {
    document.head.innerHTML = `
      <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
      <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a">`
    const tags = () =>
      [
        ...document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]"),
      ].map((m) => m.content)
    applyThemeColor(THEME_COLORS.dark)
    expect(tags()).toEqual(["#0a0a0a", "#0a0a0a"])
    applyThemeColor(THEME_COLORS.light)
    expect(tags()).toEqual(["#ffffff", "#ffffff"])
    applyThemeColor(null)
    expect(tags()).toEqual(["#ffffff", "#0a0a0a"])
    document.head.innerHTML = ""
  })

  /** Replace only the theme-color tags (next-themes keeps its own in head). */
  function setTags(...tags: [string, string][]) {
    for (const meta of document.querySelectorAll("meta[name=theme-color]"))
      meta.remove()
    for (const [scheme, color] of tags) {
      const meta = document.createElement("meta")
      meta.setAttribute("name", "theme-color")
      meta.setAttribute("media", `(prefers-color-scheme: ${scheme})`)
      meta.setAttribute("content", color)
      document.head.append(meta)
    }
  }

  it("<ThemeColor> keeps a chosen theme when the head's tags are written again", async () => {
    setTags(["light", "#ffffff"], ["dark", "#0a0a0a"])
    render(
      <ThemeProvider forcedTheme="dark">
        <ThemeColor />
      </ThemeProvider>
    )
    const light = document.querySelector<HTMLMetaElement>(
      'meta[media="(prefers-color-scheme: light)"]'
    )!
    await vi.waitFor(() => expect(light.content).toBe("#0a0a0a"))
    // A client navigation writes a fresh tag set.
    setTags(["light", "#ffffff"])
    await vi.waitFor(() =>
      expect(
        document.querySelector<HTMLMetaElement>("meta[name=theme-color]")!
          .content
      ).toBe("#0a0a0a")
    )
    setTags()
  })
})
