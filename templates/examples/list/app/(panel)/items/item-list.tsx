"use client"

import { useState } from "react"

import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { FilterChips, type Chip } from "@/components/kit/filter-chips"
import { Freshness } from "@/components/kit/freshness"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { PageHeader } from "@/components/kit/page-header"
import { Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { ErrorState, NoMatches } from "@/components/kit/states"
import {
  defineStatuses,
  StatusBadge,
  statusOf,
} from "@/components/kit/status-badge"
import { useCursorPager } from "@/hooks/use-cursor-pager"
import { useLive } from "@/hooks/use-live"
import { useSearchState } from "@/hooks/use-search-state"
import { fullStamp, plural } from "@/lib/format"

import {
  filtersKey,
  ITEM_PARAMS,
  itemsApi,
  pollKey,
  toItemsQuery,
  type Item,
  type ItemParamKey,
  type ItemsPage,
  type ItemState,
} from "../../../lib/items-api"

/** Every state the backend sends, on a kit tone (move to lib/statuses.ts). */
const ITEM_STATUS = defineStatuses<ItemState>({
  active: { tone: "ok", label: "active" },
  paused: { tone: "neutral", label: "paused" },
  failed: { tone: "danger", label: "failed" },
})

const columns: ListColumn<Item>[] = [
  {
    id: "name",
    header: "Name",
    sort: "name",
    hideable: false,
    cell: (item) => (
      <span className="font-mono text-xs font-medium">{item.name}</span>
    ),
  },
  {
    id: "state",
    header: "State",
    sort: "state",
    cell: (item) => <StatusBadge look={statusOf(ITEM_STATUS, item.state)} />,
  },
  {
    id: "owner",
    header: "Owner",
    sort: "owner",
    className: "hidden sm:table-cell",
    cell: (item) => item.owner,
  },
  {
    id: "updated",
    header: "Updated",
    sort: "updated_at",
    sortFirst: "desc",
    className: "hidden md:table-cell",
    cell: (item) => (
      <span className="text-muted-foreground tabular-nums">
        {fullStamp(item.updated_at, "minute")}
      </span>
    ),
  },
]

/**
 * The list view: filters in the URL, useLive (no skeleton on refresh, the
 * server's page one as the seed), a cursor Pager, and every state designed:
 * first load, refresh, empty, no matches, failure.
 */
export function ItemList({
  initial,
  initialKey,
  initialAt,
  initialError,
}: {
  initial: ItemsPage | undefined
  initialKey: string
  /** When the server read `initial` (withReadTime). */
  initialAt?: number
  initialError: string | null
}) {
  const [params, setParams] = useSearchState<ItemParamKey>({ ...ITEM_PARAMS })
  const pager = useCursorPager(`${filtersKey(params)}|${params.sort}`)
  const key = pollKey(params, pager.cursor)
  const live = useLive(
    (signal) => itemsApi.items(toItemsQuery(params, pager.cursor), { signal }),
    { every: 30_000, key, initial, initialKey, initialAt }
  )

  // Keep the last page on screen (busy) while another filter's page loads.
  const [last, setLast] = useState<ItemsPage | undefined>(live.data)
  if (live.data && live.data !== last) setLast(live.data)
  // The current filters' and cursor's own answer (undefined while it loads).
  const current = live.data
  const page = current ?? last
  const error =
    live.error ??
    (key === initialKey && !live.data && live.updatedAt === null
      ? initialError
      : null)
  const filtered = [params.q, params.state].filter(Boolean).length

  const facets = page?.facets.state ?? {}
  const chips: Chip<string>[] = [
    {
      value: "",
      label: "All",
      count: Object.values(facets).reduce((a, b) => a + b, 0),
    },
    ...(Object.keys(ITEM_STATUS) as ItemState[]).map((state) => ({
      value: state,
      label: ITEM_STATUS[state].label,
      count: facets[state] ?? 0,
      tone: ITEM_STATUS[state].tone,
    })),
  ]

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader
        title="Items"
        description="Every item the backend knows. Filters stay in the address, so a link shares the view."
        status={
          <Freshness
            updatedAt={live.updatedAt}
            loading={live.loading}
            error={live.error}
            onRefresh={live.reload}
          />
        }
      />

      <FilterBar
        active={filtered}
        onClear={() => setParams({ q: "", state: "" })}
        primary={
          <FilterChips
            label="State"
            chips={chips}
            value={params.state}
            onChange={(state) => setParams({ state })}
          />
        }
      >
        <FilterField id="items-q" label="Name or owner">
          <SearchInput
            id="items-q"
            value={params.q}
            onChange={(q) => setParams({ q: q.trim() })}
            placeholder="Part of a name"
          />
        </FilterField>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Couldn’t load items"
          message={
            page ? `${error} The table shows the last good answer.` : error
          }
          onRetry={live.reload}
        />
      ) : null}

      <ListTable
        label="Items"
        columns={columns}
        rows={page?.items ?? []}
        getRowId={(item) => item.id}
        sort={params.sort}
        onSortChange={(sort) => setParams({ sort })}
        loading={live.initial || (!live.data && !!last)}
        toolbar={
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {page
              ? `${plural(page.total, "item")}${filtered ? " match" : ""}`
              : error
                ? "Items unavailable"
                : "Loading items…"}
          </p>
        }
        empty={
          filtered ? (
            <NoMatches what="items" />
          ) : error ? (
            "Nothing to show until the backend answers."
          ) : (
            "No items yet."
          )
        }
        footer={
          page ? (
            <Pager
              total={page.total}
              offset={pager.offset}
              count={page.items.length}
              hasPrev={pager.hasPrev}
              // Only from the current cursor's own page: while the next page
              // loads (the last one still on screen), Next stays off, so a
              // second click can't advance the stale cursor again. Going back
              // always works, after a failed load too.
              hasNext={!!current?.next_cursor}
              onPrev={pager.prev}
              onNext={() =>
                current && pager.next(current.next_cursor, current.items.length)
              }
              // Older / Newer only reads right for newest first.
              labels={params.sort === "-updated_at" ? "time" : "sequence"}
            />
          ) : null
        }
      />
    </div>
  )
}
