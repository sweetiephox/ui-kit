"use client"

import { useState } from "react"

import { type Columns } from "@/components/kit/data-table"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { VirtualTable } from "@/components/kit/virtual-table"
import { DEMO_NOW, peerSessions, type PeerSession } from "@/lib/demo-data"
import { ago, bytes } from "@/lib/format"

const columns: Columns<PeerSession> = [
  {
    accessorKey: "id",
    header: "Session",
    cell: ({ row }) => (
      <span className="font-mono text-xs">{row.original.id}</span>
    ),
    meta: { hideable: false, className: "w-36" },
  },
  {
    accessorKey: "client",
    header: "Client",
    cell: ({ row }) => (
      <span className="block max-w-72 truncate font-mono text-xs">
        {row.original.client}
      </span>
    ),
  },
  {
    accessorKey: "node",
    header: "Node",
    cell: ({ row }) => (
      <span className="font-mono text-xs">{row.original.node}</span>
    ),
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "rxBytes",
    header: "Received",
    enableGlobalFilter: false,
    cell: ({ row }) => bytes(row.original.rxBytes),
    meta: { align: "end" },
  },
  {
    accessorKey: "txBytes",
    header: "Sent",
    enableGlobalFilter: false,
    cell: ({ row }) => bytes(row.original.txBytes),
    meta: { align: "end", className: "hidden sm:table-cell" },
  },
  {
    accessorKey: "seenAt",
    header: "Seen",
    enableGlobalFilter: false,
    sortFn: "datetime",
    cell: ({ row }) => (
      <span className="text-muted-foreground">
        {ago(row.original.seenAt, DEMO_NOW)}
      </span>
    ),
    meta: { className: "hidden lg:table-cell" },
  },
]

/** 20,000 rows in one scrolling list; only the rows in view are drawn. */
export function VirtualTableExample() {
  const [query, setQuery] = useState("")
  const rows = peerSessions()
  return (
    <VirtualTable
      label="Client sessions"
      columns={columns}
      data={rows}
      getRowId={(session) => session.id}
      globalFilter={query}
      initialSorting={[{ id: "id", desc: false }]}
      rowHref={(session) => `#${session.id}`}
      rowLabel={(session) => `Open session ${session.id}`}
      height={480}
      columnsKey="examples:sessions"
      toolbar={
        <SearchInput
          id="sessions-search"
          value={query}
          onChange={setQuery}
          placeholder="Part of a session, client or node"
        />
      }
      empty={<NoMatches what="sessions" />}
    />
  )
}
