import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { DataTable, type Columns } from "@/components/kit/data-table"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { useColumnVisibility } from "@/hooks/use-column-visibility"
import {
  COLUMN_PREFS_PREFIX,
  effectiveHidden,
  parseHidden,
  readColumnPrefs,
  resetColumnPrefsCache,
  safeStorage,
  serializeHidden,
  writeColumnPrefs,
} from "@/lib/column-prefs"

const KEY = `${COLUMN_PREFS_PREFIX}t`

beforeEach(() => {
  window.localStorage.clear()
  resetColumnPrefsCache()
})
afterEach(() => vi.restoreAllMocks())

describe("parseHidden", () => {
  it("reads the current schema", () => {
    expect(parseHidden(serializeHidden(["b", "a", "a"]))).toEqual(["a", "b"])
  })
  it.each([
    ["nothing", null],
    ["empty", ""],
    ["not JSON", "{oops"],
    ["a bare array", '["a"]'],
    ["another version", '{"v":2,"hidden":["a"]}'],
    ["hidden not a list", '{"v":1,"hidden":"a"}'],
    ["null", "null"],
  ])("%s reads as no choice", (_, raw) => {
    expect(parseHidden(raw)).toBeNull()
  })
  it("drops entries that aren't ids", () => {
    expect(parseHidden('{"v":1,"hidden":["a",3,null,"b"]}')).toEqual(["a", "b"])
  })
})

describe("effectiveHidden", () => {
  it("uses the defaults until a choice is stored", () => {
    expect(effectiveHidden(null, ["c"], ["b", "c"])).toEqual(["c"])
    expect(effectiveHidden([], ["c"], ["b", "c"])).toEqual([])
  })
  it("never hides a column that may not be hidden, nor unknown ids", () => {
    expect(effectiveHidden(["name", "gone", "b"], [], ["b"])).toEqual(["b"])
  })
})

describe("storage", () => {
  it("round-trips and notifies through the cache", () => {
    writeColumnPrefs("t", ["x"])
    expect(window.localStorage.getItem(KEY)).toBe('{"v":1,"hidden":["x"]}')
    resetColumnPrefsCache()
    expect(parseHidden(readColumnPrefs("t"))).toEqual(["x"])
    writeColumnPrefs("t", null)
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it("survives storage that throws on every call", () => {
    const broken = {
      getItem: () => {
        throw new Error("SecurityError")
      },
      setItem: () => {
        throw new Error("QuotaExceededError")
      },
      removeItem: () => {
        throw new Error("SecurityError")
      },
    }
    expect(readColumnPrefs("t", broken)).toBeNull()
    // The write fails, the choice lives in memory for this page load.
    expect(() => writeColumnPrefs("t", ["x"], broken)).not.toThrow()
    expect(parseHidden(readColumnPrefs("t", broken))).toEqual(["x"])
  })

  it("has no storage when touching localStorage throws", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError")
    })
    expect(safeStorage()).toBeNull()
    expect(readColumnPrefs("t")).toBeNull()
  })

  it("follows another tab's change (storage event)", () => {
    const { result } = renderHook(() =>
      useColumnVisibility("t", [{ id: "a", label: "A" }])
    )
    expect(result.current.isVisible("a")).toBe(true)
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: KEY,
          newValue: serializeHidden(["a"]),
        })
      )
    })
    expect(result.current.isVisible("a")).toBe(false)
  })
})

const OPTIONS = [
  { id: "name", label: "Name", hideable: false },
  { id: "region", label: "Region" },
  { id: "items", label: "Items" },
]

describe("useColumnVisibility", () => {
  it("server-renders the defaults, whatever is stored (no hydration mismatch)", () => {
    window.localStorage.setItem(KEY, serializeHidden(["region"]))
    function Probe() {
      const v = useColumnVisibility("t", OPTIONS, ["items"])
      return <span>{[...v.hidden].join(",")}</span>
    }
    expect(renderToString(<Probe />)).toContain("items")
    // The browser then applies the stored choice.
    render(<Probe />)
    expect(screen.getByText("region")).toBeInTheDocument()
  })

  it("corrupt storage falls back to the defaults", () => {
    window.localStorage.setItem(KEY, "{not json")
    const { result } = renderHook(() =>
      useColumnVisibility("t", OPTIONS, ["items"])
    )
    expect([...result.current.hidden]).toEqual(["items"])
    expect(result.current.customised).toBe(false)
  })

  it("hides, shows, resets; refuses to hide a non-hideable column", () => {
    const { result } = renderHook(() => useColumnVisibility("t", OPTIONS))
    act(() => result.current.setVisible("region", false))
    expect(result.current.isVisible("region")).toBe(false)
    expect(result.current.customised).toBe(true)
    act(() => result.current.setVisible("name", false))
    expect(result.current.isVisible("name")).toBe(true)
    act(() => result.current.reset())
    expect(result.current.hidden.size).toBe(0)
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it("does nothing without a table key", () => {
    const { result } = renderHook(() => useColumnVisibility(null, OPTIONS))
    act(() => result.current.setVisible("region", false))
    expect(result.current.isVisible("region")).toBe(true)
  })
})

type Row = { name: string; region: string; items: number }
const ROWS: Row[] = [
  { name: "alpha", region: "RU", items: 3 },
  { name: "beta", region: "EU", items: 5 },
]

describe("the tables", () => {
  it("DataTable: stored choice hides the column; the menu shows it again", async () => {
    window.localStorage.setItem(
      `${COLUMN_PREFS_PREFIX}dt`,
      serializeHidden(["region"])
    )
    const columns: Columns<Row> = [
      { accessorKey: "name", header: "Name", meta: { hideable: false } },
      { accessorKey: "region", header: "Region" },
      { accessorKey: "items", header: "Items" },
    ]
    render(
      <DataTable
        columns={columns}
        data={ROWS}
        getRowId={(r) => r.name}
        columnsKey="dt"
        empty="none"
      />
    )
    expect(screen.queryByRole("columnheader", { name: /Region/ })).toBeNull()
    expect(screen.queryByText("RU")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Columns, 1 hidden" }))
    const region = await screen.findByRole("menuitemcheckbox", {
      name: "Region",
    })
    expect(
      screen.getByRole("menuitemcheckbox", { name: "Name" })
    ).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(region)
    expect(screen.getByText("RU")).toBeInTheDocument()
    expect(
      parseHidden(window.localStorage.getItem(`${COLUMN_PREFS_PREFIX}dt`))
    ).toEqual([])
  })

  it("ListTable: hides the column in head and body, the link moves on", () => {
    window.localStorage.setItem(
      `${COLUMN_PREFS_PREFIX}lt`,
      serializeHidden(["region"])
    )
    const columns: ListColumn<Row>[] = [
      { id: "region", header: "Region", cell: (r) => r.region },
      { id: "name", header: "Name", cell: (r) => r.name },
    ]
    render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={ROWS}
        getRowId={(r) => r.name}
        rowHref={(r) => `/r/${r.name}`}
        rowLabel={(r) => `Open ${r.name}`}
        columnsKey="lt"
        empty="none"
      />
    )
    expect(screen.queryByText("RU")).toBeNull()
    expect(screen.getAllByRole("columnheader")).toHaveLength(1)
    // The link sits in the first shown cell, the name.
    const link = screen.getByRole("link", { name: "Open alpha" })
    expect(link.closest("td")).toHaveTextContent("alpha")
  })
})
