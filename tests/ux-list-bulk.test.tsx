import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
  waitFor,
} from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/link", () => ({
  default: ({
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
    <a href={href} {...rest} />
  ),
}))

import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import {
  ConfirmDialog,
  confirmPhraseMatches,
} from "@/components/kit/confirm-dialog"
import { FilterBar } from "@/components/kit/filter-bar"
import { FilterChips } from "@/components/kit/filter-chips"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Pager } from "@/components/kit/pager"
import { useRowSelection } from "@/hooks/use-row-selection"
import { bulkNeedsConfirm, namesSummary } from "@/lib/selection"

describe("selection helpers", () => {
  it("names the first three, then how many more", () => {
    expect(namesSummary(["a", "b"])).toBe("a, b")
    expect(namesSummary(["a", "b", "c", "d", "e"])).toBe("a, b, c +2")
  })
  it("confirms a bulk action off screen or past the threshold", () => {
    expect(bulkNeedsConfirm(3, 0)).toBe(false)
    expect(bulkNeedsConfirm(3, 1)).toBe(true)
    expect(bulkNeedsConfirm(11, 0)).toBe(true)
  })
  it("matches a confirm phrase trimmed and ignoring case", () => {
    expect(confirmPhraseMatches("  Delete 12 NODES ", "delete 12 nodes")).toBe(
      true
    )
    expect(confirmPhraseMatches("delete 12 node", "delete 12 nodes")).toBe(
      false
    )
  })
})

describe("ConfirmDialog type-to-confirm", () => {
  it("labels, refuses with a reason, accepts any case, keeps errors", async () => {
    const onConfirm = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Backend down."))
      .mockResolvedValueOnce()
    const onOpenChange = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete 12 nodes?"
        description="Gone."
        action="Delete nodes"
        typeToConfirm="delete 12 nodes"
        onConfirm={onConfirm}
      />
    )
    expect(await screen.findByText("Type this to confirm:")).toBeTruthy()
    const input = screen.getByRole("textbox")
    const button = screen.getByRole("button", { name: "Delete nodes" })
    expect(button.getAttribute("aria-disabled")).toBe("true")
    fireEvent.change(input, { target: { value: "delete 1" } })
    fireEvent.click(button)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.getByText(/doesn’t match the text above/)).toBeTruthy()

    fireEvent.change(input, { target: { value: " DELETE 12 Nodes " } })
    await act(async () => {
      fireEvent.click(button)
    })
    expect(onConfirm).toHaveBeenCalledTimes(1)
    // The failure stays in the dialog, after the spinner's minimum time; the
    // dialog stays open.
    expect((await screen.findByRole("alert")).textContent).toBe("Backend down.")
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    await act(async () => {
      fireEvent.click(button)
    })
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})

describe("FilterChips multiple", () => {
  function Chips() {
    const [value, setValue] = useState<string[]>([])
    return (
      <FilterChips
        label="State"
        multiple
        value={value}
        onChange={setValue}
        chips={[
          { value: "", label: "All", count: 5 },
          { value: "down", label: "Down", count: 2 },
          { value: "degraded", label: "Degraded", count: 3 },
          { value: "draining", label: "Draining" },
        ]}
      />
    )
  }
  it("toggles several states, All clears them", () => {
    render(<Chips />)
    const chip = (name: RegExp) => screen.getByRole("button", { name })
    fireEvent.click(chip(/Down/))
    fireEvent.click(chip(/Degraded/))
    expect(chip(/Down/).getAttribute("aria-pressed")).toBe("true")
    expect(chip(/Degraded/).getAttribute("aria-pressed")).toBe("true")
    expect(chip(/All/).getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(chip(/Down/))
    expect(chip(/Down/).getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(chip(/All/))
    expect(chip(/Degraded/).getAttribute("aria-pressed")).toBe("false")
    // An unknown count is shown without a number and never disabled.
    expect(chip(/Draining/).textContent).toBe("Draining")
    expect((chip(/Draining/) as HTMLButtonElement).disabled).toBe(false)
  })
})

describe("bulk runner", () => {
  it("runs one action at a time", async () => {
    let finish = () => {}
    const action = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    )
    const { result } = renderHook(() => useBulkRunner())
    let first: Promise<void> | undefined
    act(() => {
      first = result.current.run("drain", action)
      void result.current.run("drain", action)
    })
    expect(action).toHaveBeenCalledTimes(1)
    expect(result.current.busy).toBe("drain")
    await act(async () => {
      finish()
      await first
    })
    expect(result.current.busy).toBe(null)
  })
  it("a busy BulkButton keeps focus and ignores clicks", () => {
    const onClick = vi.fn()
    render(
      <BulkButton busy onClick={onClick}>
        Drain
      </BulkButton>
    )
    const button = screen.getByRole("button", { name: "Drain" })
    expect(button.getAttribute("aria-disabled")).toBe("true")
    expect((button as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})

type Row = { id: string }
const cols: ListColumn<Row>[] = [
  { id: "id", header: "Id", cell: (row) => row.id },
]

function Table({ filter }: { filter: string }) {
  const selection = useRowSelection({ resetKey: filter })
  return (
    <ListTable
      label="Rows"
      columns={cols}
      rows={[{ id: "a" }, { id: "b" }, { id: "c" }]}
      getRowId={(row) => row.id}
      selection={selection}
      selectLabel={(row) => `Select ${row.id}`}
      bulkActions={() => <BulkButton onClick={() => {}}>Drain</BulkButton>}
      empty="None"
    />
  )
}

describe("ListTable selection keyboard", () => {
  it("↑/↓ move between checkboxes, Esc clears", () => {
    render(<Table filter="" />)
    const table = screen.getByRole("table", { name: "Rows" })
    const a = within(table).getByRole("checkbox", { name: "Select a" })
    const b = within(table).getByRole("checkbox", { name: "Select b" })
    a.focus()
    fireEvent.keyDown(a, { key: "ArrowDown" })
    expect(document.activeElement).toBe(b)
    fireEvent.keyDown(b, { key: "ArrowUp" })
    expect(document.activeElement).toBe(a)
    fireEvent.click(a)
    fireEvent.click(b)
    expect(screen.getByRole("region", { name: "Bulk actions" })).toBeTruthy()
    fireEvent.keyDown(b, { key: "Escape" })
    expect(screen.queryByRole("region", { name: "Bulk actions" })).toBeNull()
  })
  it("says so when a filter change clears the selection", () => {
    const { rerender } = render(<Table filter="" />)
    const table = screen.getByRole("table", { name: "Rows" })
    fireEvent.click(within(table).getByRole("checkbox", { name: "Select a" }))
    rerender(<Table filter="lon" />)
    expect(screen.getByRole("status").textContent).toBe(
      "Selection cleared: filter changed"
    )
  })
  it("the table is the focus home (tabIndex -1)", () => {
    render(<Table filter="" />)
    const table = screen.getByRole("table", { name: "Rows" })
    expect(table.getAttribute("tabindex")).toBe("-1")
    expect(table.hasAttribute("data-table-home")).toBe(true)
  })
})

describe("Pager", () => {
  it("ends are aria-disabled (focus stays), compact names its buttons", () => {
    const onNext = vi.fn()
    render(
      <Pager
        compact
        total={50}
        offset={25}
        count={25}
        hasPrev
        hasNext={false}
        onPrev={() => {}}
        onNext={onNext}
        prevLabel="Previous"
        nextLabel="Next"
      />
    )
    const nav = screen.getByRole("navigation", { name: "Pages, top" })
    const next = within(nav).getByRole("button", { name: "Next" })
    expect(next.getAttribute("aria-disabled")).toBe("true")
    fireEvent.click(next)
    expect(onNext).not.toHaveBeenCalled()
    expect(nav.textContent).toContain("26–50 of 50")
  })
})

describe("FilterBar", () => {
  it("'Filters (n)' counts only the fields in the sheet", () => {
    render(
      <FilterBar active={2} fieldsActive={1} onClear={() => {}}>
        <span>a</span>
        <span>b</span>
      </FilterBar>
    )
    expect(screen.getByRole("button", { name: "Filters (1)" })).toBeTruthy()
  })
})
