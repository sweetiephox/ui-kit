"use client"

import { useMemo, useState } from "react"
import { PauseIcon, Trash2Icon } from "lucide-react"

import { BulkButton } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { type Columns, DataTable } from "@/components/kit/data-table"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { toastUndo } from "@/components/kit/undo-toast"
import { useRowSelection } from "@/hooks/use-row-selection"
import {
  NODES,
  NODE_STATUS,
  regionLabel,
  type FleetNode,
} from "@/lib/demo-data"
import { num } from "@/lib/format"
import { bulkConfirmPhrase, namesSummary } from "@/lib/selection"

// A client-side list: the first 40 nodes.
const FLEET = NODES.slice(0, 40)

const NOUN = { one: "node", other: "nodes" }

const columns: Columns<FleetNode> = [
  {
    accessorKey: "name",
    header: "Node",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-medium">{row.original.name}</span>
    ),
    meta: { hideable: false },
  },
  {
    accessorKey: "state",
    header: "State",
    enableGlobalFilter: false,
    cell: ({ row }) => (
      <StatusBadge look={statusOf(NODE_STATUS, row.original.state)} />
    ),
    meta: { className: "hidden sm:table-cell" },
  },
  {
    accessorKey: "region",
    header: "Region",
    enableGlobalFilter: false,
    cell: ({ row }) => regionLabel(row.original.region),
    meta: { className: "hidden md:table-cell" },
  },
  {
    id: "sessions",
    accessorFn: (node) => node.sessions ?? undefined,
    header: "Sessions",
    sortUndefined: "last",
    enableGlobalFilter: false,
    cell: ({ row }) => num(row.original.sessions),
    meta: { align: "end" },
  },
]

/**
 * Checkboxes, Shift-click ranges, the header's page checkbox, and the bulk
 * bar. Delete goes through ConfirmDialog (type-to-confirm past 10 rows) and
 * an Undo toast that restores exactly those rows. ↑/↓ move between the
 * checkboxes, Esc clears, and F6 reaches the toast's Undo.
 */
export function BulkActionsExample() {
  const [query, setQuery] = useState("")
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  const rows = useMemo(() => FLEET.filter((s) => !gone.has(s.name)), [gone])
  const rowIds = useMemo(() => rows.map((s) => s.name), [rows])
  // A new search clears the selection; deleted rows drop out of it.
  const selection = useRowSelection({ resetKey: query, rowIds })
  const [confirming, setConfirming] = useState<readonly string[] | null>(null)

  function remove(ids: readonly string[]) {
    setGone((current) => new Set([...current, ...ids]))
    selection.clear()
    toastUndo({
      title: `Deleted ${ids.length} ${ids.length === 1 ? NOUN.one : NOUN.other}`,
      description: namesSummary(ids),
      onUndo: () =>
        setGone((current) => {
          const next = new Set(current)
          for (const id of ids) next.delete(id)
          return next
        }),
    })
  }

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(node) => node.name}
        globalFilter={query}
        pageSize={8}
        rowHref={(node) => `#${node.name}`}
        rowLabel={(node) => `Open ${node.name}`}
        selection={selection}
        selectionNoun={NOUN}
        selectLabel={(node) => `Select ${node.name}`}
        toolbar={
          <SearchInput
            id="bulk-search"
            value={query}
            onChange={setQuery}
            placeholder="Part of a name"
          />
        }
        bulkActions={(ids) => (
          <>
            <BulkButton
              icon={<PauseIcon data-icon="inline-start" aria-hidden />}
              onClick={() => {
                selection.clear()
                toastUndo({
                  title: `Drain started on ${ids.length} ${ids.length === 1 ? NOUN.one : NOUN.other}`,
                  description: namesSummary(ids),
                  type: "success",
                  onUndo: () => selection.set(ids),
                })
              }}
            >
              Drain
            </BulkButton>
            <BulkButton
              destructive
              icon={<Trash2Icon data-icon="inline-start" aria-hidden />}
              onClick={() => setConfirming(ids)}
            >
              Delete
            </BulkButton>
          </>
        )}
        empty={<NoMatches what="nodes" />}
      />
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null)
        }}
        title={`Delete ${confirming?.length ?? 0} ${confirming?.length === 1 ? NOUN.one : NOUN.other}?`}
        description={
          <span className="font-mono text-xs">{confirming?.join(", ")}</span>
        }
        action={`Delete ${confirming?.length === 1 ? NOUN.one : NOUN.other}`}
        typeToConfirm={bulkConfirmPhrase(
          "delete",
          confirming?.length ?? 0,
          NOUN
        )}
        onConfirm={() => {
          if (confirming) remove(confirming)
        }}
      />
    </>
  )
}
