import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const navigate = vi.fn()
vi.mock("next/link", () => ({
  default: ({
    href,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event)
        event.preventDefault()
        navigate(href)
      }}
    />
  ),
}))

import { DataTable, type Columns } from "@/components/kit/data-table"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { useRowSelection, type RowSelection } from "@/hooks/use-row-selection"
import {
  BULK_TYPE_THRESHOLD,
  bulkConfirmPhrase,
  pageState,
  prune,
  toggleOne,
  togglePage,
  toggleRange,
} from "@/lib/selection"

const ORDER = ["a", "b", "c", "d", "e"]
const set = (...ids: string[]) => new Set(ids)

describe("selection logic", () => {
  it("toggles one id", () => {
    expect([...toggleOne(set(), "a", true)]).toEqual(["a"])
    expect([...toggleOne(set("a"), "a", false)]).toEqual([])
  })

  it("selects an inclusive range from the anchor, either direction", () => {
    expect([...toggleRange(set(), ORDER, "b", "d", true)].sort()).toEqual([
      "b",
      "c",
      "d",
    ])
    expect([...toggleRange(set(), ORDER, "d", "b", true)].sort()).toEqual([
      "b",
      "c",
      "d",
    ])
  })

  it("a range takes the clicked row's new state (deselect a range)", () => {
    const all = set(...ORDER)
    expect([...toggleRange(all, ORDER, "a", "c", false)].sort()).toEqual([
      "d",
      "e",
    ])
  })

  it("without an anchor on screen a range is a single toggle", () => {
    expect([...toggleRange(set(), ORDER, null, "c", true)]).toEqual(["c"])
    expect([...toggleRange(set(), ORDER, "zz", "c", true)]).toEqual(["c"])
  })

  it("page state and the page checkbox", () => {
    expect(pageState(set(), [])).toBe("none")
    expect(pageState(set("a"), ["a", "b"])).toBe("some")
    expect(pageState(set("a", "b", "x"), ["a", "b"])).toBe("all")
    // some → select the page, keeping other pages' ids
    expect([...togglePage(set("a", "x"), ["a", "b"])].sort()).toEqual([
      "a",
      "b",
      "x",
    ])
    // all → clear the page only
    expect([...togglePage(set("a", "b", "x"), ["a", "b"])]).toEqual(["x"])
  })

  it("prunes to the rows that still exist, in row order", () => {
    expect(prune(set("c", "gone", "a"), ORDER)).toEqual(["a", "c"])
  })

  it("asks to type a phrase only past the threshold", () => {
    const noun = { one: "node", other: "nodes" }
    expect(
      bulkConfirmPhrase("Delete", BULK_TYPE_THRESHOLD, noun)
    ).toBeUndefined()
    expect(bulkConfirmPhrase("Delete", 12, noun)).toBe("delete 12 nodes")
    expect(bulkConfirmPhrase("Delete", 1, noun, 0)).toBe("delete 1 node")
  })
})

describe("useRowSelection", () => {
  it("anchors ranges on the last row clicked", () => {
    const { result } = renderHook(() => useRowSelection())
    act(() => result.current.toggle("b", true))
    act(() => result.current.toggle("d", true, { range: true, order: ORDER }))
    expect([...result.current.ids].sort()).toEqual(["b", "c", "d"])
    // The anchor moved to d: Shift on a now runs a..d.
    act(() => result.current.toggle("a", false, { range: true, order: ORDER }))
    expect(result.current.ids).toEqual([])
  })

  it("clears when the reset key (the filter) changes", () => {
    const { result, rerender } = renderHook(
      ({ q }) => useRowSelection({ resetKey: q }),
      { initialProps: { q: "" } }
    )
    act(() => result.current.toggle("a", true))
    rerender({ q: "" })
    expect(result.current.count).toBe(1)
    rerender({ q: "oz" })
    expect(result.current.count).toBe(0)
  })

  it("drops ids that left the data, and keeps them across a re-ordered poll", () => {
    const { result, rerender } = renderHook(
      ({ rowIds }) => useRowSelection({ rowIds }),
      { initialProps: { rowIds: ["a", "b", "c"] } }
    )
    act(() => result.current.set(["a", "c"]))
    rerender({ rowIds: ["c", "b", "a"] })
    expect(result.current.ids).toEqual(["c", "a"])
    rerender({ rowIds: ["b", "a"] })
    expect(result.current.ids).toEqual(["a"])
    expect(result.current.isSelected("c")).toBe(false)
  })
})

type Row = { name: string; items: number }
const ROWS: Row[] = ["alpha", "beta", "gamma", "delta"].map((name, i) => ({
  name,
  items: 10 - i,
}))
const COLUMNS: Columns<Row> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "items", header: "Items" },
]

function Harness({
  data,
  onSelection,
}: {
  data: Row[]
  onSelection?: (s: RowSelection) => void
}) {
  const selection = useRowSelection({ rowIds: data.map((r) => r.name) })
  onSelection?.(selection)
  return (
    <DataTable
      columns={COLUMNS}
      data={data}
      getRowId={(r) => r.name}
      rowHref={(r) => `/r/${r.name}`}
      rowLabel={(r) => `Open ${r.name}`}
      selection={selection}
      selectLabel={(r) => `Select ${r.name}`}
      bulkActions={(ids) => <button type="button">Act on {ids.length}</button>}
      empty="none"
    />
  )
}

const box = (name: string) =>
  screen.getByRole("checkbox", { name: `Select ${name}` })
const checked = (name: string) => box(name).getAttribute("aria-checked")

describe("DataTable selection", () => {
  it("checks a row without opening it; the bulk bar counts", () => {
    navigate.mockClear()
    render(<Harness data={ROWS} />)
    fireEvent.click(box("beta"))
    expect(checked("beta")).toBe("true")
    expect(navigate).not.toHaveBeenCalled()
    const bar = screen.getByRole("region", { name: "Bulk actions" })
    expect(within(bar).getByText("1 row selected")).toBeInTheDocument()
    expect(
      within(bar).getByRole("button", { name: "Act on 1" })
    ).toBeInTheDocument()
    // The row link is in the name cell, not the checkbox cell.
    expect(
      box("beta").closest("td")?.querySelector("[data-row-link]")
    ).toBeNull()
  })

  it("Shift-click selects the range on screen", () => {
    render(<Harness data={ROWS} />)
    fireEvent.click(box("alpha"))
    fireEvent.pointerDown(box("gamma"), { shiftKey: true })
    fireEvent.click(box("gamma"), { shiftKey: true })
    expect(["alpha", "beta", "gamma", "delta"].map(checked)).toEqual([
      "true",
      "true",
      "true",
      "false",
    ])
  })

  it("Shift+mousedown on a box doesn't start a text selection, and focuses the box", () => {
    render(<Harness data={ROWS} />)
    const shifted = fireEvent.mouseDown(box("gamma"), { shiftKey: true })
    // fireEvent returns false when the default was prevented.
    expect(shifted).toBe(false)
    expect(document.activeElement).toBe(box("gamma"))
    // A plain mousedown keeps the browser's default.
    expect(fireEvent.mouseDown(box("beta"))).toBe(true)
  })

  it("the header checkbox: indeterminate, then all on the page, then none", () => {
    render(<Harness data={ROWS} />)
    const all = screen.getByRole("checkbox", {
      name: "Select all rows on this page",
    })
    fireEvent.click(box("alpha"))
    expect(all).toHaveAttribute("aria-checked", "mixed")
    fireEvent.click(all)
    expect(all).toHaveAttribute("aria-checked", "true")
    expect(
      screen.getByText("4 rows selected", { selector: "span[aria-hidden]" })
    ).toBeInTheDocument()
    fireEvent.click(all)
    expect(all).toHaveAttribute("aria-checked", "false")
    expect(screen.queryByRole("region", { name: "Bulk actions" })).toBeNull()
  })

  it("survives re-sorting and a poll with a new array; a removed row drops out", () => {
    let latest: RowSelection | undefined
    const { rerender } = render(
      <Harness data={ROWS} onSelection={(s) => (latest = s)} />
    )
    fireEvent.click(box("beta"))
    fireEvent.click(box("delta"))
    fireEvent.click(screen.getByRole("button", { name: /Items/ }))
    expect(checked("beta")).toBe("true")
    expect(checked("delta")).toBe("true")
    rerender(
      <Harness
        data={ROWS.map((r) => ({ ...r })).reverse()}
        onSelection={(s) => (latest = s)}
      />
    )
    expect(checked("beta")).toBe("true")
    rerender(
      <Harness
        data={ROWS.filter((r) => r.name !== "delta")}
        onSelection={(s) => (latest = s)}
      />
    )
    expect(latest?.ids).toEqual(["beta"])
  })

  it("Clear empties the selection", () => {
    render(<Harness data={ROWS} />)
    fireEvent.click(box("alpha"))
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }))
    expect(checked("alpha")).toBe("false")
  })
})

describe("ListTable selection", () => {
  const columns: ListColumn<Row>[] = [
    { id: "name", header: "Name", cell: (r) => r.name },
  ]
  function Paged({ page }: { page: Row[] }) {
    const selection = useRowSelection()
    return (
      <ListTable
        label="Rows"
        columns={columns}
        rows={page}
        getRowId={(r) => r.name}
        rowHref={(r) => `/r/${r.name}`}
        selection={selection}
        selectLabel={(r) => `Select ${r.name}`}
        bulkActions={() => null}
        empty="none"
      />
    )
  }

  it("keeps other pages' ids; the header covers this page", () => {
    const { rerender } = render(<Paged page={ROWS.slice(0, 2)} />)
    fireEvent.click(box("alpha"))
    rerender(<Paged page={ROWS.slice(2)} />)
    const all = screen.getByRole("checkbox", {
      name: "Select all rows on this page",
    })
    expect(all).toHaveAttribute("aria-checked", "false")
    fireEvent.click(all)
    expect(
      screen.getByText("3 rows selected", { selector: "span[aria-hidden]" })
    ).toBeInTheDocument()
    rerender(<Paged page={ROWS.slice(0, 2)} />)
    expect(checked("alpha")).toBe("true")
    expect(checked("beta")).toBe("false")
  })
})
