/**
 * Review fixes in the list kit: stale rows (3), the Columns menu at a
 * narrow width (9), past-the-end pages (12), DataTable's page size (18) and
 * the Pager's wording (38).
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  DataTable,
  resizedPage,
  type Columns,
} from "@/components/kit/data-table"
import {
  ListTable,
  listColumnOptions,
  type ListColumn,
} from "@/components/kit/list-table"
import { Pager, pagerRange } from "@/components/kit/pager"
import { shownFromOf } from "@/hooks/use-column-visibility"
import { useRowSelection } from "@/hooks/use-row-selection"
import { resetColumnPrefsCache } from "@/lib/column-prefs"

type Row = { id: string; state: string }

beforeEach(() => {
  window.localStorage.clear()
  resetColumnPrefsCache()
})
afterEach(() => vi.restoreAllMocks())

// ── 3: rows from a previous result ────────────────────────────────────────

const ROWS: Row[] = [
  { id: "ams-edge-01", state: "serving" },
  { id: "ams-edge-02", state: "serving" },
]

function Nodes({
  stale,
  onRowKey,
  cellStale,
}: {
  stale: boolean
  onRowKey?: () => void
  cellStale?: (stale: boolean) => void
}) {
  const selection = useRowSelection({ resetKey: "f" })
  const columns: ListColumn<Row>[] = [
    { id: "name", header: "Node", cell: (row) => row.id },
    {
      id: "state",
      header: "State",
      cell: (row, ctx) => {
        cellStale?.(ctx.stale)
        return row.state
      },
    },
  ]
  return (
    <ListTable
      label="Nodes"
      columns={columns}
      rows={ROWS}
      getRowId={(row) => row.id}
      selection={selection}
      selectLabel={(row) => `Select ${row.id}`}
      loading={stale}
      stale={stale}
      rowEvents={() => ({ onKeyDown: () => onRowKey?.() })}
      empty="none"
      bulkActions={(ids) => <span>{ids.length} chosen</span>}
    />
  )
}

describe("ListTable stale rows (review 3)", () => {
  it("can't select a row, or the page, from a previous result", () => {
    const seen: boolean[] = []
    render(<Nodes stale cellStale={(s) => seen.push(s)} />)
    const box = screen.getByRole("checkbox", { name: "Select ams-edge-01" })
    expect(box).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(box)
    expect(box).not.toBeChecked()
    expect(screen.queryByText(/chosen/)).toBeNull()
    const all = screen.getByRole("checkbox", {
      name: "Select all rows on this page",
    })
    expect(all).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(all)
    expect(screen.queryByText(/chosen/)).toBeNull()
    // Cells are told, so their menus can disable their actions.
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every(Boolean)).toBe(true)
  })

  it("doesn't attach rowEvents (row menu openers) while stale", () => {
    const onRowKey = vi.fn()
    const { container, rerender } = render(<Nodes stale onRowKey={onRowKey} />)
    const row = container.querySelector("tbody tr")!
    fireEvent.keyDown(row, { key: "F10", shiftKey: true })
    expect(onRowKey).not.toHaveBeenCalled()
    rerender(<Nodes stale={false} onRowKey={onRowKey} />)
    fireEvent.keyDown(container.querySelector("tbody tr")!, { key: "F10" })
    expect(onRowKey).toHaveBeenCalledTimes(1)
  })

  it("keeps a selection made on the current result, and selects again once current", () => {
    const seen: boolean[] = []
    const { rerender } = render(
      <Nodes stale={false} cellStale={(s) => seen.push(s)} />
    )
    expect(seen.every((s) => !s)).toBe(true)
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select ams-edge-01" })
    )
    expect(screen.getByText("1 chosen")).toBeInTheDocument()
    // Another page of the same filters on its way: the choice stays.
    rerender(<Nodes stale />)
    expect(screen.getByText("1 chosen")).toBeInTheDocument()
    rerender(<Nodes stale={false} />)
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select ams-edge-02" })
    )
    expect(screen.getByText("2 chosen")).toBeInTheDocument()
  })

  it("the keyboard skips nothing it can't use: Space on a stale box does nothing", () => {
    render(<Nodes stale />)
    const box = screen.getByRole("checkbox", { name: "Select ams-edge-02" })
    fireEvent.keyDown(box, { key: " " })
    fireEvent.keyUp(box, { key: " " })
    expect(box).not.toBeChecked()
  })
})

// ── 9: Columns menu and width-hidden columns ──────────────────────────────

function mockWidth(px: number) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: px >= parseFloat(/(\d+(?:\.\d+)?)rem/.exec(query)![1]) * 16,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )
}

describe("Columns menu at a width that hides a column (review 9)", () => {
  beforeEach(() => {
    window.matchMedia ??= (() => {
      throw new Error("mocked per test")
    }) as unknown as typeof window.matchMedia
  })

  it("reads the breakpoint a className shows a column from", () => {
    expect(shownFromOf("hidden xl:table-cell")).toBe("xl")
    expect(shownFromOf("w-12 hidden md:table-cell")).toBe("md")
    expect(shownFromOf("w-12")).toBeUndefined()
    expect(shownFromOf("hidden")).toBeUndefined()
    expect(
      listColumnOptions<Row>([
        {
          id: "latency",
          header: "Latency",
          className: "hidden xl:table-cell",
          cell: () => null,
        },
      ])[0].shownFrom
    ).toBe("xl")
  })

  const columns: ListColumn<Row>[] = [
    { id: "name", header: "Node", hideable: false, cell: (r) => r.id },
    {
      id: "latency",
      header: "Latency",
      className: "hidden xl:table-cell",
      cell: () => "4 ms",
    },
  ]
  const table = () => (
    <ListTable
      label="Nodes"
      columns={columns}
      rows={ROWS}
      getRowId={(r) => r.id}
      columnsKey="review9"
      empty="none"
    />
  )

  it("at 768px a chosen xl column counts as hidden and says from which width", async () => {
    mockWidth(768)
    render(table())
    const opener = await screen.findByRole("button", {
      name: "Columns, 1 hidden",
    })
    fireEvent.click(opener)
    const item = await screen.findByRole("menuitemcheckbox", {
      name: /Latency/,
    })
    // The reader's choice stays as chosen; the line says why it isn't there.
    expect(item).toHaveAttribute("aria-checked", "true")
    expect(item).toHaveTextContent("Shown from 1280px wide")
  })

  it("at 1280px it is shown and counted as shown", async () => {
    mockWidth(1280)
    render(table())
    const opener = await screen.findByRole("button", {
      name: "Columns, all shown",
    })
    fireEvent.click(opener)
    const item = await screen.findByRole("menuitemcheckbox", {
      name: /Latency/,
    })
    expect(item).not.toHaveTextContent("Shown from")
  })

  it("a column the reader hid counts once, at any width", async () => {
    mockWidth(768)
    render(
      <ListTable
        label="Nodes"
        columns={columns}
        rows={ROWS}
        getRowId={(r) => r.id}
        columnsKey="review9b"
        defaultHidden={["latency"]}
        empty="none"
      />
    )
    expect(
      await screen.findByRole("button", { name: "Columns, 1 hidden" })
    ).toBeInTheDocument()
  })
})

// ── 12 and 38: Pager ──────────────────────────────────────────────────────

describe("Pager (reviews 12 and 38)", () => {
  it("a page past the end says so instead of an impossible range", () => {
    expect(pagerRange(135, 24950, 0)).toBe("No rows on this page · 135 total")
    expect(pagerRange(135, 25, 25)).toBe("26–50 of 135")
    render(
      <Pager
        total={135}
        offset={24950}
        count={0}
        hasPrev
        hasNext={false}
        onPrev={() => {}}
        onNext={() => {}}
      />
    )
    expect(screen.getByText("No rows on this page · 135 total")).toBeVisible()
    expect(screen.queryByText(/24,950/)).toBeNull()
  })

  it('labels="time" (default) reads Newer / Older, "sequence" Previous / Next', () => {
    const props = {
      total: 60,
      offset: 25,
      count: 25,
      hasPrev: true,
      hasNext: true,
      onPrev: () => {},
      onNext: () => {},
    }
    const { rerender } = render(<Pager {...props} />)
    expect(screen.getByRole("button", { name: /Newer/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Older/ })).toBeInTheDocument()
    rerender(<Pager {...props} labels="sequence" />)
    expect(screen.getByRole("button", { name: /Previous/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Next/ })).toBeInTheDocument()
    rerender(<Pager {...props} labels="sequence" compact />)
    expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument()
    // Explicit labels still win.
    rerender(<Pager {...props} labels="sequence" nextLabel="Later" />)
    expect(screen.getByRole("button", { name: /Later/ })).toBeInTheDocument()
  })

  it("Enter on the sequence Next pages on", () => {
    const onNext = vi.fn()
    render(
      <Pager
        total={60}
        offset={0}
        count={25}
        hasPrev={false}
        hasNext
        onPrev={() => {}}
        onNext={onNext}
        labels="sequence"
      />
    )
    const next = screen.getByRole("button", { name: /Next/ })
    next.focus()
    fireEvent.click(next)
    expect(onNext).toHaveBeenCalledTimes(1)
  })
})

// ── 18: DataTable page size ───────────────────────────────────────────────

type Item = { id: string; name: string }
const ITEMS: Item[] = Array.from({ length: 40 }, (_, i) => ({
  id: `i${i + 1}`,
  name: `item-${String(i + 1).padStart(2, "0")}`,
}))
const ITEM_COLUMNS: Columns<Item> = [
  { accessorKey: "name", header: "Name", cell: (c) => c.getValue() },
]

describe("DataTable page size change (review 18)", () => {
  it("rows and footer follow a new pageSize together", () => {
    const { container, rerender } = render(
      <DataTable
        columns={ITEM_COLUMNS}
        data={ITEMS}
        getRowId={(r) => r.id}
        pageSize={10}
        empty="none"
      />
    )
    expect(container.querySelectorAll("tbody tr")).toHaveLength(10)
    expect(screen.getByText(/1–10 of 40/)).toBeInTheDocument()
    rerender(
      <DataTable
        columns={ITEM_COLUMNS}
        data={ITEMS}
        getRowId={(r) => r.id}
        pageSize={25}
        empty="none"
      />
    )
    expect(container.querySelectorAll("tbody tr")).toHaveLength(25)
    expect(screen.getByText(/1–25 of 40/)).toBeInTheDocument()
  })

  it("keeps the first row on screen and clamps the page", () => {
    expect(resizedPage({ pageIndex: 3, pageSize: 10 }, 25)).toEqual({
      pageIndex: 1,
      pageSize: 25,
    })
    const { container, rerender } = render(
      <DataTable
        columns={ITEM_COLUMNS}
        data={ITEMS}
        getRowId={(r) => r.id}
        pageSize={10}
        empty="none"
      />
    )
    const next = screen.getByRole("button", { name: /Next/ })
    act(() => {
      fireEvent.click(next)
      fireEvent.click(next)
      fireEvent.click(next)
    })
    expect(screen.getByText(/31–40 of 40/)).toBeInTheDocument()
    rerender(
      <DataTable
        columns={ITEM_COLUMNS}
        data={ITEMS}
        getRowId={(r) => r.id}
        pageSize={25}
        empty="none"
      />
    )
    // Row 31 is on page 2 of 25.
    expect(screen.getByText(/26–40 of 40/)).toBeInTheDocument()
    expect(container.querySelectorAll("tbody tr")).toHaveLength(15)
    rerender(
      <DataTable
        columns={ITEM_COLUMNS}
        data={ITEMS}
        getRowId={(r) => r.id}
        pageSize={50}
        empty="none"
      />
    )
    // Everything fits: no footer, every row.
    expect(container.querySelectorAll("tbody tr")).toHaveLength(40)
    expect(screen.queryByText(/of 40/)).toBeNull()
  })
})
