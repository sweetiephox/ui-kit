"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  FilterIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

import {
  drainBlocked,
  NODES_CHANGED,
  nodesChanged,
  resumes,
} from "@/components/examples/node-actions"
import { BulkButton, tableHome, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { FilterChips, type Chip } from "@/components/kit/filter-chips"
import { Freshness } from "@/components/kit/freshness"
import { LinkButton } from "@/components/kit/link-button"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { afterPageChange, Pager } from "@/components/kit/pager"
import { RowMenu, rowMenuOpeners } from "@/components/kit/row-menu"
import { SearchInput } from "@/components/kit/search-input"
import { ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, StatusDot, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { useCommands } from "@/hooks/use-commands"
import { useLive } from "@/hooks/use-live"
import { useRowSelection } from "@/hooks/use-row-selection"
import { useSearchState } from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import {
  demoApi,
  type BulkAction,
  type BulkResult,
  type NodesPage,
} from "@/lib/demo-api"
import {
  DEMO_NOW,
  NODE_STATUS,
  REGIONS,
  regionLabel,
  ROLES,
  type NodeState,
  type NodeSummary,
} from "@/lib/demo-data"
import {
  activeFilters,
  cursorOfPage,
  filtersKey,
  joinList,
  NODE_PARAMS,
  PAGE_SIZE,
  pageOfCursor,
  pollKey,
  splitList,
  toNodesQuery,
  type NodeParamKey,
} from "@/lib/demo-filters"
import { ago, num, percent, plural, withUnit } from "@/lib/format"
import {
  bulkConfirmPhrase,
  bulkNeedsConfirm,
  namesSummary,
  offPage,
  offPageNote,
} from "@/lib/selection"

const NOUN = { one: "node", other: "nodes" }
const TABLE_ID = "nodes-table"
const CLEARED = {
  q: "",
  state: "",
  region: "",
  role: "",
  expiring: "",
  attention: "",
  page: "",
}
const STALE_HINT = "Waiting for the current results"
const VERB = { drain: "Drain", resume: "Resume", delete: "Delete" } as const
// Phones have no headers to click. The default stays "name" (NODE_PARAMS):
// this is the inventory, where an operator looks a node up and pages
// through a stable order; trouble has its own views (the overview's
// attention list, `?attention=1`), and "Worst first" is one tap away.
const SORTS = [
  { value: "name", label: "Name" },
  { value: "severity", label: "Worst first" },
  { value: "-sessions", label: "Most sessions" },
  { value: "-load", label: "Highest load" },
]

const columns: ListColumn<NodeSummary>[] = [
  {
    id: "name",
    header: "Node",
    sort: "name",
    hideable: false,
    cell: (node) => (
      <span className="font-mono text-xs font-medium">{node.name}</span>
    ),
  },
  {
    id: "state",
    header: "State",
    // Worst first, not alphabetical: down, degraded, … serving.
    sort: "severity",
    cell: (node) => <StatusBadge look={statusOf(NODE_STATUS, node.state)} />,
  },
  {
    id: "region",
    header: "Region",
    sort: "region",
    className: "hidden md:table-cell",
    cell: (node) => regionLabel(node.region),
  },
  {
    id: "role",
    header: "Role",
    className: "hidden lg:table-cell",
    cell: (node) => <Tag>{node.role}</Tag>,
  },
  {
    id: "sessions",
    header: "Sessions",
    sort: "sessions",
    sortFirst: "desc",
    align: "end",
    cell: (node) => num(node.sessions),
  },
  {
    id: "load",
    header: "Load",
    sort: "load",
    sortFirst: "desc",
    align: "end",
    className: "hidden sm:table-cell",
    cell: (node) => percent(node.load, 0),
  },
  {
    id: "latency",
    header: "Latency",
    sort: "latency",
    sortFirst: "desc",
    align: "end",
    className: "hidden xl:table-cell",
    cell: (node) => withUnit(node.latencyMs, "ms"),
  },
  {
    id: "seen",
    header: "Last seen",
    className: "hidden lg:table-cell",
    cell: (node) => (
      <span className="text-muted-foreground">
        {ago(node.lastSeenAt, DEMO_NOW)}
      </span>
    ),
  },
]

type Handlers = {
  run: (action: BulkAction, names: readonly string[]) => void
  confirmDelete: (names: readonly string[]) => void
}

/**
 * The list page, end to end (patterns/list-page): the Server Component
 * fetched the URL's page with its filters; this view takes over with
 * useLive (no skeleton on refresh), keeps filters, sort and page in the URL
 * (reload, Back and links keep them), and offers bulk and row actions.
 *
 * - Writes reload the list and end with an Undo toast that runs the inverse
 *   call (drain → resume, delete → restore).
 * - Bulk actions run one at a time (`useBulkRunner`); a large or partly
 *   off-screen drain confirms first; a failed bulk confirm keeps its dialog
 *   open with the server's words.
 * - A new filter's page dims the stale rows and says "Searching…"; a failed
 *   first load shows only the error (no counts, no "nothing enrolled").
 */
export function NodeList({
  initial,
  initialKey,
  initialAt,
  initialError,
}: {
  initial: NodesPage | undefined
  initialKey: string
  /** When the server read `initial` (withReadTime). */
  initialAt?: number
  initialError: string | null
}) {
  const [params, setParams] = useSearchState<NodeParamKey>({ ...NODE_PARAMS })
  // Every filter change goes back to page 1.
  const setFilter = (next: Partial<Record<NodeParamKey, string>>) =>
    setParams({ ...next, page: "" })
  const filters = filtersKey(params)
  const key = pollKey(params, null)
  const live = useLive(
    (signal) => demoApi.nodes(toNodesQuery(params, null), { signal }),
    { every: 30_000, key, initial, initialKey, initialAt }
  )

  // A write from another page (an Undo raised on the detail page).
  const reload = useRef(live.reload)
  useEffect(() => {
    reload.current = live.reload
  })
  useEffect(() => {
    const on = () => reload.current()
    window.addEventListener(NODES_CHANGED, on)
    return () => window.removeEventListener(NODES_CHANGED, on)
  }, [])

  // Keep the last page on screen (dimmed, busy) while another one loads.
  const [last, setLast] = useState<
    { data: NodesPage; filters: string } | undefined
  >(live.data ? { data: live.data, filters } : undefined)
  if (live.data && live.data !== last?.data)
    setLast({ data: live.data, filters })
  const page = live.data ?? last?.data
  const error =
    live.error ??
    (key === initialKey && !live.data && live.updatedAt === null
      ? initialError
      : null)
  const unavailable = !!error && !page
  const waiting = !live.data && !!last && !error
  const searching = waiting && last.filters !== filters
  // The rows on screen answer another query (a filter, sort or page on its
  // way, or one that failed): nothing on them can be selected or acted on.
  const stale = !live.data && !!last

  const selection = useRowSelection({ resetKey: filters })
  const runner = useBulkRunner()
  const [confirming, setConfirming] = useState<readonly string[] | null>(null)
  const [draining, setDraining] = useState<readonly string[] | null>(null)
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const pageNames = (page?.items ?? []).map((node) => node.name)

  const facets = page?.facets
  const states = splitList(params.state)
  const chips: Chip<string>[] = [
    {
      value: "",
      label: "All",
      count: facets
        ? Object.values(facets.state).reduce((a, b) => a + b, 0)
        : undefined,
    },
    ...(Object.keys(NODE_STATUS) as NodeState[]).map((state) => ({
      value: state,
      label: NODE_STATUS[state].label,
      count: facets ? (facets.state[state] ?? 0) : undefined,
      tone: NODE_STATUS[state].tone,
    })),
  ]
  const active = activeFilters(params)
  const clear = () => setParams(CLEARED)

  useCommands([
    {
      id: "nodes:new",
      label: "Enrol a node",
      group: "Nodes",
      icon: <PlusIcon aria-hidden />,
      href: "/demo/nodes/new",
    },
    {
      id: "nodes:down",
      label: "Show down or degraded nodes",
      group: "Nodes",
      keywords: ["filter", "failed", "trouble"],
      icon: <FilterIcon aria-hidden />,
      run: () => setParams({ ...CLEARED, state: "down,degraded" }),
    },
    {
      id: "nodes:expiring",
      label: "Show certificates expiring soon (Settings › warning window)",
      group: "Nodes",
      keywords: ["filter", "cert"],
      icon: <FilterIcon aria-hidden />,
      run: () => setParams({ ...CLEARED, expiring: "1" }),
    },
  ])

  /** Undo: the inverse call on exactly the nodes that changed. A throw
   *  becomes toastUndo's "Couldn’t undo". */
  async function undo(action: "resume" | "restore", names: string[]) {
    const result = await demoApi.bulk(action, names)
    nodesChanged()
    if (result.done.length)
      toast.add({
        title:
          action === "restore"
            ? `Restored ${plural(result.done.length, "node")}`
            : `Drain undone on ${plural(result.done.length, "node")}`,
        description: namesSummary(result.done),
        type: "success",
      })
    if (result.failed.length)
      toast.add({
        title: `Undo skipped ${plural(result.failed.length, "node")}`,
        description: result.failed
          .map((f) => `${f.name}: ${f.error}`)
          .join(" "),
        type: "error",
      })
  }

  function announce(action: BulkAction, result: BulkResult) {
    const done = result.done
    if (done.length) {
      const what = plural(done.length, "node")
      const description = namesSummary(done)
      if (action === "resume")
        toast.add({ title: `Resumed ${what}`, description, type: "success" })
      else
        toastUndo({
          title:
            action === "drain" ? `Drain started on ${what}` : `Deleted ${what}`,
          description,
          type: "success",
          onUndo: () => undo(action === "drain" ? "resume" : "restore", done),
        })
    }
    if (result.failed.length)
      toast.add({
        title: `${VERB[action]} skipped ${plural(result.failed.length, "node")}`,
        description: result.failed
          .map((f) => `${f.name}: ${f.error}`)
          .join(" "),
        type: "error",
      })
  }

  /**
   * One bulk call. In a dialog a failed request throws (the dialog keeps
   * the message and stays open); otherwise it toasts. The failures stay
   * selected, so a retry is one click.
   */
  async function runBulk(
    action: BulkAction,
    names: readonly string[],
    { inDialog = false, select = true } = {}
  ) {
    let result: BulkResult
    try {
      result = await demoApi.bulk(action, names)
    } catch (caught) {
      if (inDialog) throw caught
      toast.add({
        title: `${VERB[action]} failed`,
        description: describeError(caught),
        type: "error",
      })
      return
    }
    announce(action, result)
    if (select) selection.set(result.failed.map((f) => f.name))
    live.reload()
  }

  // The row menus' actions, read when clicked (the columns stay memoised).
  const handlers = useRef<Handlers>(null)
  const deleteFromMenu = useRef(false)
  useEffect(() => {
    handlers.current = {
      run: (action, names) =>
        void runner.run(action, () =>
          runBulk(action, names, { select: false })
        ),
      confirmDelete: (names) => {
        deleteFromMenu.current = true
        setConfirming(names)
      },
    }
  })

  const withMenu = useMemo<ListColumn<NodeSummary>[]>(
    () => [
      ...columns,
      {
        id: "actions",
        header: <span className="sr-only">Actions</span>,
        label: "Actions",
        hideable: false,
        align: "end",
        className: "w-12",
        cell: (node, { stale }) => {
          const blocked = stale
            ? STALE_HINT
            : resumes(node.state)
              ? null
              : drainBlocked(node.state)
          return (
            <RowMenu
              label={`Actions for ${node.name}`}
              open={menuFor === node.name}
              onOpenChange={(open) => setMenuFor(open ? node.name : null)}
              items={[
                resumes(node.state)
                  ? {
                      label: "Resume",
                      icon: PlayIcon,
                      disabled: !!blocked,
                      hint: blocked ?? undefined,
                      onSelect: () =>
                        handlers.current?.run("resume", [node.name]),
                    }
                  : {
                      label: "Drain",
                      icon: PauseIcon,
                      disabled: !!blocked,
                      hint: blocked ?? undefined,
                      onSelect: () =>
                        handlers.current?.run("drain", [node.name]),
                    },
                {
                  label: "Delete",
                  icon: Trash2Icon,
                  destructive: "dialog",
                  disabled: stale,
                  hint: stale ? STALE_HINT : undefined,
                  onSelect: () => handlers.current?.confirmDelete([node.name]),
                },
              ]}
            />
          )
        },
      },
    ],
    [menuFor]
  )

  const goTo = (cursor: string | null) => {
    setParams({ page: pageOfCursor(cursor) })
    afterPageChange(document.getElementById(TABLE_ID))
  }
  const pager = (compact: boolean) =>
    page ? (
      <Pager
        compact={compact}
        total={page.total}
        offset={page.offset}
        count={page.items.length}
        hasPrev={!!page.prev_cursor}
        hasNext={!!page.next_cursor}
        onPrev={() => goTo(page.prev_cursor)}
        onNext={() => goTo(page.next_cursor)}
        // Sorted by name, state or load, never newest first.
        labels="sequence"
      />
    ) : null

  const pastEnd = !!page && page.items.length === 0 && page.total > 0
  const count = !page
    ? unavailable
      ? "Node count unavailable"
      : "Loading nodes…"
    : searching
      ? "Searching…"
      : waiting
        ? "Loading the page…"
        : active
          ? `${plural(page.total, "node")} match`
          : plural(page.total, "node")
  const returnFocus = () => tableHome(document.getElementById(TABLE_ID))

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader
        title="Nodes"
        description="Every node in the fleet. Filters stay in the address, so a link shares the view."
        // A live line, not an action: in `status` it sits under the action
        // and never counts as a second action that drops the button below.
        status={
          <Freshness
            updatedAt={live.updatedAt}
            loading={live.loading}
            error={error}
            onRefresh={live.reload}
          />
        }
        actions={
          <LinkButton href="/demo/nodes/new" variant="default" size="default">
            <PlusIcon data-icon="inline-start" aria-hidden />
            Enrol node
          </LinkButton>
        }
      />

      <FilterBar
        active={active}
        // The chips sit outside the phone sheet: "Filters (n)" counts the rest.
        fieldsActive={active - (params.state ? 1 : 0)}
        onClear={clear}
        primary={
          <FilterChips
            label="State"
            multiple
            chips={chips}
            value={states}
            onChange={(values) => setFilter({ state: joinList(values) })}
          />
        }
      >
        <FilterField
          id="nodes-q"
          label="Name, address or tag"
          hint="Words separated by spaces must all match"
        >
          <SearchInput
            id="nodes-q"
            value={params.q}
            onChange={(q) => setFilter({ q: q.trim() })}
            placeholder="Part of a name, or a * pattern"
            aria-describedby="nodes-q-hint"
          />
        </FilterField>
        <FilterField id="nodes-region" label="Region">
          <MultiSelect
            id="nodes-region"
            labelledBy="nodes-region-label"
            placeholder="Any region"
            multiple
            noun="regions"
            className="min-w-36"
            options={REGIONS.map((region) => ({
              value: region.id,
              label: region.label,
              count: facets?.region[region.id] ?? 0,
            }))}
            value={splitList(params.region)}
            onChange={(value) => setFilter({ region: joinList(value) })}
          />
        </FilterField>
        <FilterField id="nodes-role" label="Role">
          <MultiSelect
            id="nodes-role"
            labelledBy="nodes-role-label"
            placeholder="Any role"
            multiple
            noun="roles"
            className="min-w-32"
            options={ROLES.map((role) => ({
              value: role,
              label: role,
              count: facets?.role[role] ?? 0,
            }))}
            value={splitList(params.role)}
            onChange={(value) => setFilter({ role: joinList(value) })}
          />
        </FilterField>
        <FilterToggle
          label="Certificate"
          checked={params.expiring === "1"}
          onCheckedChange={(on) => setFilter({ expiring: on ? "1" : "" })}
        >
          Expires soon
        </FilterToggle>
        {/* Only when set (the overview's "needs attention" link): it stays
            visible so it can be turned off, without widening the row otherwise. */}
        {params.attention === "1" ? (
          <FilterToggle
            label="Attention"
            checked={params.attention === "1"}
            onCheckedChange={(on) => setFilter({ attention: on ? "1" : "" })}
          >
            Needs attention
          </FilterToggle>
        ) : null}
      </FilterBar>

      {error ? (
        <ErrorState
          title="Couldn’t load nodes"
          message={
            page ? `${error} The table shows the last good answer.` : error
          }
          onRetry={live.reload}
        />
      ) : null}

      {/* Nothing loaded yet and the request failed: no table, no counts, no
          "nothing enrolled" (the fleet isn't gone, the answer is). */}
      {unavailable ? null : (
        <ListTable
          id={TABLE_ID}
          label="Nodes"
          columns={withMenu}
          rows={page?.items ?? []}
          getRowId={(node) => node.name}
          rowHref={(node) => `/demo/nodes/${encodeURIComponent(node.name)}`}
          rowLabel={(node) => `Open ${node.name}`}
          rowEvents={(node) =>
            rowMenuOpeners((open) => setMenuFor(open ? node.name : null))
          }
          sort={params.sort}
          onSortChange={(sort) => setParams({ sort, page: "" })}
          sortOptions={SORTS}
          loading={live.initial || waiting}
          stale={stale}
          columnsKey="demo:nodes"
          defaultHidden={["latency"]}
          selection={selection}
          selectionNoun={NOUN}
          selectLabel={(node) => `Select ${node.name}`}
          bulkBusy={!!runner.busy}
          toolbar={
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {count}
              </p>
              {pager(true)}
            </div>
          }
          mobileRow={(node) => (
            <span className="grid gap-1">
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium">
                  {node.name}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {node.sessions === null
                    ? "no sessions"
                    : plural(node.sessions, "session")}
                </span>
              </span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <StatusDot look={statusOf(NODE_STATUS, node.state)} />
                {regionLabel(node.region)} · {node.role}
              </span>
            </span>
          )}
          bulkActions={(ids, context) => (
            <>
              <BulkButton
                busy={runner.busy === "drain"}
                blocked={!!runner.busy}
                icon={<PauseIcon data-icon="inline-start" aria-hidden />}
                onClick={() => {
                  if (bulkNeedsConfirm(ids.length, context.offPage.length))
                    setDraining(ids)
                  else void runner.run("drain", () => runBulk("drain", ids))
                }}
              >
                Drain
              </BulkButton>
              <BulkButton
                busy={runner.busy === "resume"}
                blocked={!!runner.busy}
                icon={<PlayIcon data-icon="inline-start" aria-hidden />}
                onClick={() =>
                  void runner.run("resume", () => runBulk("resume", ids))
                }
              >
                Resume
              </BulkButton>
              <BulkButton
                destructive
                blocked={!!runner.busy}
                icon={<Trash2Icon data-icon="inline-start" aria-hidden />}
                onClick={() => {
                  deleteFromMenu.current = false
                  setConfirming(ids)
                }}
              >
                Delete
              </BulkButton>
            </>
          )}
          empty={
            pastEnd ? (
              <span className="inline-flex flex-col items-center gap-2">
                This page is past the end of the list.
                <span className="flex flex-wrap justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setParams({ page: "" })}
                  >
                    First page
                  </Button>
                  {/* The last row of the last page deleted: one page back. */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setParams({
                        page: pageOfCursor(
                          cursorOfPage(Math.ceil(page.total / PAGE_SIZE))
                        ),
                      })
                    }
                  >
                    Last page
                  </Button>
                </span>
              </span>
            ) : active ? (
              <span className="inline-flex flex-col items-center gap-2">
                <NoMatches what="nodes" />
                <Button variant="outline" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              </span>
            ) : (
              "No nodes enrolled yet."
            )
          }
          footer={pager(false)}
        />
      )}

      <ConfirmDialog
        open={draining !== null}
        onOpenChange={(open) => {
          if (!open) setDraining(null)
        }}
        destructive={false}
        title={`Drain ${plural(draining?.length ?? 0, "node")}?`}
        description={
          <span className="grid gap-2">
            <span>
              Their sessions move to other nodes. Undo, or Resume, puts them
              back in service.
            </span>
            <span className="font-mono text-xs">
              {namesSummary(draining ?? [], 20)}
            </span>
            {draining ? (
              <span>{offPageNote(offPage(draining, pageNames))}</span>
            ) : null}
          </span>
        }
        action={`Drain ${draining?.length === 1 ? NOUN.one : NOUN.other}`}
        returnFocus={returnFocus}
        onConfirm={() =>
          draining
            ? runner.run("drain", () =>
                runBulk("drain", draining, { inDialog: true })
              )
            : undefined
        }
      />

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null)
        }}
        title={
          confirming?.length === 1
            ? `Delete ${confirming[0]}?`
            : `Delete ${plural(confirming?.length ?? 0, "node")}?`
        }
        description={
          <span className="grid gap-2">
            <span>
              Their probes and history are deleted and their addresses freed.
              Nodes that still hold sessions are skipped: drain them first.
            </span>
            {(confirming?.length ?? 0) > 1 ? (
              <span className="font-mono text-xs">
                {confirming?.join(", ")}
              </span>
            ) : null}
            {/* Selection survives paging: say which rows are out of sight. */}
            {confirming ? (
              <span>{offPageNote(offPage(confirming, pageNames))}</span>
            ) : null}
          </span>
        }
        action={`Delete ${confirming?.length === 1 ? NOUN.one : NOUN.other}`}
        typeToConfirm={bulkConfirmPhrase(
          "delete",
          confirming?.length ?? 0,
          NOUN
        )}
        returnFocus={returnFocus}
        onConfirm={() =>
          confirming
            ? runner.run("delete", () =>
                runBulk("delete", confirming, {
                  inDialog: true,
                  // From a row menu: leave the selection alone.
                  select: !deleteFromMenu.current,
                })
              )
            : undefined
        }
      />
    </div>
  )
}
