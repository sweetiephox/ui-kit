"use client"

import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NoMatches } from "@/components/kit/states"
import { Time } from "@/components/kit/time"
import { dur, money, num } from "@/lib/format"

type Invoice = {
  id: string
  customer: string
  issued: string
  amount: number
  lines: number
  took: number
}

const INVOICES: Invoice[] = [
  {
    id: "2041",
    customer: "acme",
    issued: "2026-11-18T09:00:00Z",
    amount: 1240.5,
    lines: 12,
    took: 4,
  },
  {
    id: "2040",
    customer: "globex",
    issued: "2026-11-17T15:30:00Z",
    amount: 310,
    lines: 3,
    took: 2,
  },
  {
    id: "2039",
    customer: "initech",
    issued: "2026-11-17T08:10:00Z",
    amount: 8790.25,
    lines: 41,
    took: 11,
  },
]

const columns: ListColumn<Invoice>[] = [
  {
    id: "id",
    header: "Invoice",
    // The row's name: the menu lists it checked and disabled.
    hideable: false,
    cell: (invoice) => (
      <span className="font-mono text-xs">{invoice.id}</span>
    ),
  },
  { id: "customer", header: "Customer", cell: (invoice) => invoice.customer },
  {
    id: "issued",
    header: "Issued",
    cell: (invoice) => <Time iso={invoice.issued} />,
  },
  {
    id: "lines",
    header: "Lines",
    align: "end",
    // Still width-hidden below md when ticked in the menu.
    className: "hidden md:table-cell",
    cell: (invoice) => num(invoice.lines),
  },
  {
    id: "took",
    header: "Render time",
    align: "end",
    cell: (invoice) => dur(invoice.took),
  },
  {
    id: "amount",
    header: "Amount",
    align: "end",
    cell: (invoice) => money(invoice.amount),
  },
]

/**
 * `columnsKey` adds the Columns menu and remembers the choice per table in
 * localStorage; "Render time" starts hidden (`defaultHidden`).
 */
export function ColumnVisibilityExample() {
  return (
    <ListTable
      label="Invoices"
      columns={columns}
      rows={INVOICES}
      getRowId={(invoice) => invoice.id}
      rowHref={(invoice) => `#invoice-${invoice.id}`}
      rowLabel={(invoice) => `Open invoice ${invoice.id}`}
      columnsKey="examples:invoices"
      defaultHidden={["took"]}
      empty={<NoMatches what="invoices" />}
      // Phones get two-line rows; the Columns menu hides there.
      mobileRow={(invoice) => (
        <>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span className="font-mono text-xs">{invoice.id}</span>
            <span className="tabular-nums">{money(invoice.amount)}</span>
          </span>
          <span className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">{invoice.customer}</span>
            <Time iso={invoice.issued} />
          </span>
        </>
      )}
    />
  )
}
