import { render, screen, within } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { beforeAll, describe, expect, it } from "vitest"

import { type Columns } from "@/components/kit/data-table"
import { VirtualTable } from "@/components/kit/virtual-table"

beforeAll(() => {
  // jsdom has no layout: give the scroller a 440px viewport.
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 440,
  })
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  })
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

type Row = { id: string; n: number }
const ROWS: Row[] = Array.from({ length: 20_000 }, (_, i) => ({
  id: `r${i}`,
  n: i,
}))
const COLUMNS: Columns<Row> = [
  { accessorKey: "id", header: "Id" },
  { accessorKey: "n", header: "N" },
]

function Table() {
  return (
    <VirtualTable
      label="Rows"
      columns={COLUMNS}
      data={ROWS}
      getRowId={(r) => r.id}
      rowHref={(r) => `/r/${r.id}`}
      rowLabel={(r) => `Open ${r.id}`}
      height={440}
      empty="none"
    />
  )
}

describe("VirtualTable", () => {
  it("names the table, counts every row, and draws only a window", () => {
    render(<Table />)
    const table = screen.getByRole("table", { name: "Rows" })
    expect(table).toHaveAttribute("aria-rowcount", "20001")
    const rows = within(table).getAllByRole("row")
    expect(rows.length).toBeLessThan(60)
    expect(rows[0]).toHaveAttribute("aria-rowindex", "1")
    expect(rows[1]).toHaveAttribute("aria-rowindex", "2")
    expect(
      screen.getByRole("region", { name: "Rows, 20,000 rows, scrolls" })
    ).toHaveAttribute("tabindex", "0")
  })

  it("server-renders the first screen of rows", () => {
    const html = renderToString(<Table />)
    expect(html).toContain("Open r0")
    expect(html).not.toContain("Open r500")
  })
})
