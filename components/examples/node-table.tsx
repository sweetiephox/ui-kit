"use client"

import { useMemo } from "react"
import { PauseIcon, PlayIcon, ServerIcon } from "lucide-react"

import { type Columns, DataTable } from "@/components/kit/data-table"
import { type Chip, FilterChips } from "@/components/kit/filter-chips"
import { RowMenu } from "@/components/kit/row-menu"
import { SearchInput } from "@/components/kit/search-input"
import { StatusBadge, StatusDot, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { useSearchState } from "@/hooks/use-search-state"
import { demoApi } from "@/lib/demo-api"
import {
  DEMO_NOW,
  NODE_STATUS,
  type NodeState,
  type NodeSummary,
} from "@/lib/demo-data"
import { ago, num, percent } from "@/lib/format"

type StateFilter = "all" | NodeState

/**
 * A client-side list (DataTable pages and sorts in the browser): state chips
 * with counts, a search, sortable columns, a ⋯ row menu. Filters live in the
 * URL (useSearchState), so Back from a detail page restores them. Render
 * inside <Suspense>. A server-paged list is ListTable instead (node-list.tsx).
 */
export function NodeTable({
  nodes,
  loading = false,
  hrefBase = "/demo/nodes",
}: {
  nodes: NodeSummary[] | undefined
  loading?: boolean
  hrefBase?: string
}) {
  const [params, setParams] = useSearchState({ q: "", state: "all" })
  const state: StateFilter = Object.hasOwn(NODE_STATUS, params.state)
    ? (params.state as NodeState)
    : "all"
  const all = useMemo(() => nodes ?? [], [nodes])

  const chips = useMemo<Chip<StateFilter>[]>(() => {
    const tally = new Map<NodeState, number>()
    for (const node of all)
      tally.set(node.state, (tally.get(node.state) ?? 0) + 1)
    return [
      { value: "all", label: "All", count: all.length },
      ...(Object.keys(NODE_STATUS) as NodeState[]).map((key) => ({
        value: key,
        label: NODE_STATUS[key].label,
        count: tally.get(key) ?? 0,
        tone: NODE_STATUS[key].tone,
      })),
    ]
  }, [all])

  const rows = useMemo(
    () => (state === "all" ? all : all.filter((node) => node.state === state)),
    [all, state]
  )

  const columns = useMemo<Columns<NodeSummary>>(() => {
    async function act(verb: "drain" | "resume", node: NodeSummary) {
      try {
        await demoApi[verb](node.name)
        toast.add({
          title: verb === "drain" ? "Drain started" : "Node resumed",
          description: node.name,
          type: "success",
        })
      } catch (error) {
        toast.add({
          title: verb === "drain" ? "Couldn’t drain" : "Couldn’t resume",
          description: error instanceof Error ? error.message : undefined,
          type: "error",
        })
      }
    }
    return [
      {
        accessorKey: "name",
        header: "Node",
        cell: ({ row }) => (
          <div className="grid gap-1">
            <span className="font-mono text-xs font-medium">
              {row.original.name}
            </span>
            {/* Phones drop the State column; the state rides under the name. */}
            <StatusDot
              look={statusOf(NODE_STATUS, row.original.state)}
              className="sm:hidden"
            />
          </div>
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
        accessorKey: "role",
        header: "Role",
        cell: ({ row }) => <Tag>{row.original.role}</Tag>,
        meta: { className: "hidden md:table-cell" },
      },
      {
        id: "load",
        // null means "not reporting"; v9 only treats undefined as missing.
        accessorFn: (node) => node.load ?? undefined,
        header: "Load",
        sortUndefined: "last",
        enableGlobalFilter: false,
        cell: ({ row }) =>
          row.original.load === null ? (
            <span className="text-muted-foreground">not reporting</span>
          ) : (
            percent(row.original.load, 0)
          ),
        meta: { align: "end", className: "hidden lg:table-cell" },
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
      {
        id: "lastSeenAt",
        accessorFn: (node) => node.lastSeenAt ?? undefined,
        header: "Last seen",
        sortUndefined: "last",
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {ago(row.original.lastSeenAt, DEMO_NOW)}
          </span>
        ),
        meta: { className: "hidden md:table-cell" },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <RowMenu
            label={`Actions for ${row.original.name}`}
            items={[
              {
                label: "Drain",
                icon: PauseIcon,
                onSelect: () => act("drain", row.original),
              },
              {
                label: "Resume",
                icon: PlayIcon,
                onSelect: () => act("resume", row.original),
              },
            ]}
          />
        ),
        meta: { align: "end", className: "w-12" },
      },
    ]
  }, [])

  const filtered = params.q !== "" || state !== "all"
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="State"
          chips={chips}
          value={state}
          onChange={(value) => setParams({ state: value })}
        />
        <SearchInput
          id="node-table-search"
          value={params.q}
          onChange={(q) => setParams({ q })}
          placeholder="Part of a name"
          className="w-full sm:w-64"
        />
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        getRowId={(node) => node.name}
        globalFilter={params.q}
        pageSize={8}
        initialSorting={[{ id: "name", desc: false }]}
        rowHref={(node) => `${hrefBase}/${encodeURIComponent(node.name)}`}
        rowLabel={(node) => `Open ${node.name}`}
        empty={
          <span className="inline-flex flex-col items-center gap-2">
            <ServerIcon className="size-5" aria-hidden />
            {filtered
              ? `No ${state === "all" ? "" : `${NODE_STATUS[state].label} `}node matches${params.q ? ` “${params.q}”` : ""}.`
              : "No nodes enrolled yet."}
            {filtered ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setParams({ q: "", state: "all" })}
              >
                Clear filters
              </Button>
            ) : null}
          </span>
        }
      />
    </div>
  )
}
