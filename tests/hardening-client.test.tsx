import { renderToString } from "react-dom/server"
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/edit",
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock("next/link", () => ({
  default: ({
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
    <a href={href} {...rest} />
  ),
}))

type AddOptions = {
  title?: string
  type?: string
  actionProps?: { onClick?: () => void }
}
const toastMock = vi.hoisted(() => ({
  added: [] as AddOptions[],
}))
vi.mock("@/components/ui/toast", () => ({
  toast: {
    add: (options: AddOptions) => {
      toastMock.added.push(options)
      return `t${toastMock.added.length}`
    },
    close: () => {},
  },
}))

import { BulkBar } from "@/components/kit/bulk-bar"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { PanelProvider, useNow } from "@/components/kit/panel-context"
import { RowMenu } from "@/components/kit/row-menu"
import { SecretField } from "@/components/kit/secret-field"
import { Stat } from "@/components/kit/stat"
import { toastUndo } from "@/components/kit/undo-toast"
import { useLive } from "@/hooks/use-live"
import {
  COLUMN_PREFS_PREFIX,
  readColumnPrefs,
  resetColumnPrefsCache,
} from "@/lib/column-prefs"
import { ago, day, DASH, until } from "@/lib/format"
import { jobReducer, useJob, type Job } from "@/lib/job"
import { safeHref } from "@/lib/safe-href"
import { offPage, offPageCount, offPageNote } from "@/lib/selection"
import { PANEL_STORAGE_PREFIX, panelStorageKey, slugOf } from "@/lib/utils"
import type { Fetcher } from "@/lib/api"

beforeEach(() => {
  toastMock.added.length = 0
  push.mockClear()
})

describe("safeHref", () => {
  it.each(["/", "/nodes/12", "/nodes?tab=log#x", "/a/b%2Fc"])(
    "keeps the app path %s",
    (href) => {
      expect(safeHref(href)).toBe(href)
    }
  )
  it.each([
    "https://evil.example/x",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/a\\b",
    "javascript:alert(1)",
    " /nodes",
    "nodes/12",
    "",
    "mailto:a@b",
  ])("drops %j", (href) => {
    expect(safeHref(href)).toBeUndefined()
  })
  it("drops non-strings without throwing", () => {
    expect(safeHref(undefined)).toBeUndefined()
    expect(safeHref(null)).toBeUndefined()
    expect(safeHref(42)).toBeUndefined()
  })

  it("Stat with an off-site href renders as a plain stat", () => {
    render(<Stat label="Down" value="3" href="https://evil.example" />)
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText("3")).toBeInTheDocument()
  })

  it("ListTable leaves a row with an unsafe href unlinked", () => {
    type Row = { id: string; href: string }
    const columns: ListColumn<Row>[] = [
      { id: "id", header: "Id", cell: (r) => r.id },
    ]
    render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={[
          { id: "ok", href: "/rows/ok" },
          { id: "bad", href: "//evil.example" },
        ]}
        getRowId={(r) => r.id}
        rowHref={(r) => r.href}
        rowLabel={(r) => `Open ${r.id}`}
        empty="none"
      />
    )
    expect(screen.getByRole("link", { name: "Open ok" })).toHaveAttribute(
      "href",
      "/rows/ok"
    )
    expect(screen.queryByRole("link", { name: "Open bad" })).toBeNull()
    expect(screen.getByText("bad")).toBeInTheDocument()
  })

  it("NotificationsBell shows no Open button for an off-site href", () => {
    render(
      <NotificationsBell
        items={[
          { id: 1, title: "Good", read: false, href: "/runs/1" },
          { id: 2, title: "Bad", read: false, href: "https://evil.example" },
        ]}
        unread={2}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }))
    const links = [...document.querySelectorAll("a[href]")]
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute("href", "/runs/1")
    expect(screen.getByText("Bad")).toBeInTheDocument()
  })
})

describe("RowMenu async actions", () => {
  const open = (onSelect: () => unknown) =>
    render(
      <RowMenu
        label="Actions"
        open
        items={[
          {
            label: "Delete",
            onSelect,
            destructive: { title: "Deleted", onUndo: () => {} },
          },
        ]}
      />
    )

  it("shows the undo toast only after the promise resolves", async () => {
    let resolve = () => {}
    open(() => new Promise<void>((r) => (resolve = r)))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }))
    expect(toastMock.added).toHaveLength(0)
    await act(async () => resolve())
    expect(toastMock.added.map((t) => t.title)).toEqual(["Deleted"])
  })

  it("shows an error toast, no undo, when the promise rejects", async () => {
    const unhandled = vi.fn()
    process.on("unhandledRejection", unhandled)
    open(() => Promise.reject(new Error("500")))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }))
    await waitFor(() => expect(toastMock.added).toHaveLength(1))
    expect(toastMock.added[0]).toMatchObject({
      title: "Couldn’t delete",
      type: "error",
    })
    await new Promise((r) => setTimeout(r, 0))
    process.off("unhandledRejection", unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })

  it("keeps a plain handler's toast synchronous", async () => {
    open(() => "a toast id")
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }))
    expect(toastMock.added.map((t) => t.title)).toEqual(["Deleted"])
  })

  it("renders an unsafe item href as a disabled item, not a link", async () => {
    render(
      <RowMenu
        label="Actions"
        open
        items={[{ label: "Open", href: "https://evil.example" }]}
      />
    )
    const item = await screen.findByRole("menuitem", { name: "Open" })
    expect(item.tagName).not.toBe("A")
    expect(item).toHaveAttribute("aria-disabled", "true")
  })
})

describe("toastUndo", () => {
  it("runs Undo at most once", async () => {
    const onUndo = vi.fn()
    toastUndo({ title: "Deleted", onUndo })
    const click = toastMock.added[0].actionProps?.onClick
    click?.()
    click?.()
    await Promise.resolve()
    await Promise.resolve()
    expect(onUndo).toHaveBeenCalledTimes(1)
  })
})

describe("useJob ids and visibility", () => {
  afterEach(() => vi.useRealTimers())

  it("matches a job id that comes back as a string", () => {
    const started = jobReducer<Job>(
      { phase: "idle" },
      { type: "started", job: { id: 12, state: "running" } }
    )
    const next = jobReducer<Job>(started, {
      type: "polled",
      job: { id: "12", state: "done" },
    })
    expect(next.phase).toBe("done")
    if (next.phase === "done") expect(next.job.id).toBe(12)
  })

  it("polls at once when a hidden tab becomes visible", async () => {
    vi.useFakeTimers()
    let hidden = true
    const spy = vi
      .spyOn(document, "hidden", "get")
      .mockImplementation(() => hidden)
    const fetcher = vi.fn(
      async () => ({ id: 1, state: "running" }) satisfies Job
    ) as unknown as Fetcher
    const { result } = renderHook(() =>
      useJob({ endpoint: "/jobs", fetcher, pollMs: 2000, slowPollMs: 30_000 })
    )
    act(() => result.current.start({ id: 1, state: "running" }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(fetcher).not.toHaveBeenCalled()
    hidden = false
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })
})

describe("useLive seed", () => {
  it("never shows the page-load seed again after the first answer", async () => {
    const fetcher = vi.fn(async () => "fresh")
    const { result, rerender } = renderHook(
      ({ k }) => useLive(fetcher, { key: k, initial: "seed" }),
      { initialProps: { k: "a" } }
    )
    expect(result.current.data).toBe("seed")
    await waitFor(() => expect(result.current.data).toBe("fresh"))
    fetcher.mockImplementation(() => new Promise<string>(() => {}))
    rerender({ k: "b" })
    rerender({ k: "a" })
    expect(result.current.seeded).toBe(false)
    expect(result.current.data).not.toBe("seed")
  })
})

describe("LeaveGuard own Back", () => {
  it("does not ask after a save and a quick re-edit", async () => {
    window.history.replaceState(null, "", "/edit")
    const { result, rerender } = renderHook(
      ({ dirty }) => useLeaveGuard(dirty),
      { initialProps: { dirty: true } }
    )
    expect(window.history.state).toMatchObject({ __kitLeaveGuard: true })
    // Saved: the cleanup steps off the spare entry (history.back, async).
    rerender({ dirty: false })
    await act(async () => {
      await Promise.resolve()
    })
    // Edited again before that Back has landed.
    rerender({ dirty: true })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(result.current.leaveTo).toBeNull()
    // The new edit is still guarded: a spare entry is in place again.
    expect(window.history.state).toMatchObject({ __kitLeaveGuard: true })
  })
})

describe("format without a now", () => {
  it("prints a dash, never NaN, when now is missing or unparseable", () => {
    const at = "2026-11-03T11:56:00Z"
    expect(ago(at, null)).toBe(DASH)
    expect(ago(at, "not a date")).toBe(DASH)
    expect(ago(at, Number.NaN)).toBe(DASH)
    expect(until(at, undefined)).toBe(DASH)
    expect(until(at, "garbage")).toBe(DASH)
    expect(ago("garbage", "2026-11-03T12:00:00Z")).toBe("never")
    expect(day(at, null)).toBe("3 Nov 2026")
    expect(day(at, "2026-11-04T00:00:00Z")).toBe("3 Nov")
  })

  it("useNow is null in the server render without a server now", () => {
    function Probe() {
      return <span>{useNow() ?? "none"}</span>
    }
    expect(renderToString(<Probe />)).toContain("none")
    expect(
      renderToString(
        <PanelProvider now="2026-11-03T12:00:00Z">
          <Probe />
        </PanelProvider>
      )
    ).toContain("2026-11-03T12:00:00Z")
  })

  it("useNow falls back to the browser clock on the client", () => {
    const { result } = renderHook(() => useNow())
    expect(Number.isNaN(Date.parse(result.current ?? ""))).toBe(false)
  })
})

describe("selection on other pages", () => {
  it("finds, counts and names the selected ids off the page", () => {
    expect(offPage(["a", "x", "b", "y"], ["a", "b", "c"])).toEqual(["x", "y"])
    expect(offPageCount(0)).toBe("")
    expect(offPageCount(1)).toBe("1 on another page")
    expect(offPageCount(3)).toBe("3 on other pages")
    expect(offPageNote([])).toBe("")
    expect(offPageNote(["x"])).toBe("1 of them is on another page: x.")
    expect(offPageNote(["x", "y", "z"], 2)).toBe(
      "3 of them are on other pages: x, y and 1 more."
    )
  })

  it("BulkBar says how many selected rows are out of sight", () => {
    render(
      <BulkBar count={3} offPage={1} onClear={() => {}}>
        <span />
      </BulkBar>
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      "3 rows selected · 1 on another page"
    )
  })

  it("ListTable passes the off-page ids to bulkActions", () => {
    type Row = { id: string }
    const bulk = vi.fn(() => null)
    const selection = {
      ids: ["a", "z"],
      count: 2,
      isSelected: (id: string) => id === "a" || id === "z",
      toggle: () => {},
      pageState: () => "some" as const,
      togglePage: () => {},
      set: () => {},
      clear: () => {},
    }
    render(
      <ListTable<Row>
        label="Rows"
        columns={[{ id: "id", header: "Id", cell: (r) => r.id }]}
        rows={[{ id: "a" }, { id: "b" }]}
        getRowId={(r) => r.id}
        empty="none"
        selection={selection}
        bulkActions={bulk}
      />
    )
    expect(bulk).toHaveBeenCalledWith(["a", "z"], { offPage: ["z"] })
    expect(screen.getByRole("status")).toHaveTextContent(
      "2 rows selected · 1 on another page"
    )
  })
})

describe("storage keys and SecretField", () => {
  it("prefixes every key with the panel's slug", () => {
    expect(slugOf("Edge Board 2")).toBe("edge-board-2")
    expect(slugOf("***")).toBe("panel")
    expect(PANEL_STORAGE_PREFIX).toBe("kit:ui-kit:")
    expect(panelStorageKey("trail")).toBe("kit:ui-kit:trail")
    expect(COLUMN_PREFS_PREFIX).toBe("kit:ui-kit:columns:")
  })

  it("moves a column choice from the old unprefixed key", () => {
    window.localStorage.clear()
    resetColumnPrefsCache()
    const raw = JSON.stringify({ v: 1, hidden: ["region"] })
    window.localStorage.setItem("kit:columns:old", raw)
    expect(readColumnPrefs("old")).toBe(raw)
    expect(window.localStorage.getItem(`${COLUMN_PREFS_PREFIX}old`)).toBe(raw)
    expect(window.localStorage.getItem("kit:columns:old")).toBeNull()
  })

  it("is never a password input and keeps the secret out of the DOM while hidden", () => {
    render(
      <SecretField id="tok" value="s3cret-token-value" label="API token" />
    )
    const input = screen.getByRole("textbox", { name: "API token" })
    expect(input).toHaveAttribute("type", "text")
    expect(input).toHaveAttribute("autocomplete", "off")
    expect(input).toHaveAttribute("data-1p-ignore")
    expect(input).toHaveAttribute("data-lpignore", "true")
    expect(input).not.toHaveValue("s3cret-token-value")
    expect(document.body.innerHTML).not.toContain("s3cret-token-value")
    fireEvent.click(screen.getByRole("button", { name: "Show API token" }))
    expect(input).toHaveValue("s3cret-token-value")
    fireEvent.click(screen.getByRole("button", { name: "Hide API token" }))
    expect(input).not.toHaveValue("s3cret-token-value")
  })
})
