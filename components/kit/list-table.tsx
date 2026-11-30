"use client"

import { useId, useMemo, useRef } from "react"

import { BulkBar } from "@/components/kit/bulk-bar"
import { TableToolbar } from "@/components/kit/columns-menu"
import { RowLink } from "@/components/kit/row-link"
import {
  SelectAllCheckbox,
  SelectCell,
  SelectHead,
  SelectRowCheckbox,
} from "@/components/kit/row-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  shownFromOf,
  useColumnVisibility,
  type ColumnOption,
} from "@/hooks/use-column-visibility"
import type { RowSelection } from "@/hooks/use-row-selection"
import { safeHref } from "@/lib/safe-href"
import { offPage, type BulkContext } from "@/lib/selection"
import { cn } from "@/lib/utils"
import { SortHead } from "@/components/kit/sort-head"

export type ListColumn<T> = {
  id: string
  header: React.ReactNode
  /** `ctx.stale`: the row is from a previous result (ListTable `stale`):
   *  render no live actions (disable a RowMenu's mutating items). */
  cell: (row: T, ctx: { index: number; stale: boolean }) => React.ReactNode
  align?: "start" | "end"
  /** On th and td: widths and responsive hiding, e.g. "hidden lg:table-cell". */
  className?: string
  /** Server sort field; makes the header a sort button. */
  sort?: string
  /** First click sorts this way (default "asc"; times and severities want "desc"). */
  sortFirst?: "asc" | "desc"
  /** The Columns menu's name for it, when `header` isn't a plain string. */
  label?: string
  /** false: always shown, the menu can't hide it (the name column). */
  hideable?: boolean
}

/** The Columns menu's entries: columns with a name (`label` or a string header). */
export function listColumnOptions<T>(columns: ListColumn<T>[]): ColumnOption[] {
  return columns.flatMap((column) => {
    const label =
      column.label ??
      (typeof column.header === "string" ? column.header : undefined)
    return label
      ? [
          {
            id: column.id,
            label,
            hideable: column.hideable !== false,
            shownFrom: shownFromOf(column.className),
          },
        ]
      : []
  })
}

function nextSort(
  current: string | undefined,
  field: string,
  first: "asc" | "desc"
) {
  if (current === field) return `-${field}`
  if (current === `-${field}`) return field
  return first === "desc" ? `-${field}` : field
}

/**
 * The server-paged list table (jobs, events, audit logs). The kit's
 * DataTable pages and sorts in the browser; this one renders the page it is
 * given and reports sort changes, so the server sorts and pages with cursors.
 *
 * - Rows with `rowHref` open as a whole (DESIGN.md › Rows that open): the
 *   row is `row-host` (hover background, pointer) and holds a `RowLink`, a
 *   real link stretched over it named by `rowLabel` ("Open invoice 2041"). Tab
 *   stops on each row (ring inset), Enter opens, ↑/↓ move between rows,
 *   ⌘/Ctrl/middle-click open a new tab. Chips and buttons in the cells keep
 *   their own click. No chevron column. Don't also link the row's own name
 *   ; rows without `rowHref` don't light up.
 * - `sort` is the API's form (`-fired_at`); header buttons cycle it.
 * - `loading` with no rows shows skeleton rows; with rows, the table stays
 *   and is marked busy (a refresh never blanks it).
 * - `mobileRow` replaces the table below `sm` with a list of two-line rows.
 *
 * - `columnsKey` adds the Columns menu and remembers the choice; it covers
 *   the table only (the phone list is its own rendering), so the menu hides
 *   where `mobileRow` takes over.
 * - `selection` adds a checkbox column (and a checkbox on each phone row,
 *   with "Select all on page" above them); `bulkActions` renders the
 *   BulkBar. Selection survives paging: ids from other pages stay selected,
 *   and the header checkbox covers this page. ↑/↓ move between checkboxes;
 *   Esc anywhere in the table or the bar clears the selection. A filter
 *   change that clears it says so ("Selection cleared: filter changed").
 * - `loading` with rows (a new filter's page on its way) dims the rows and
 *   marks them busy: say "Searching…" in the toolbar's count meanwhile.
 * - `stale`: the rows on screen answer another query than the current one
 *   (another filter, sort or page on its way, or its request failed). Row
 *   checkboxes and "select all" are disabled, `rowEvents` aren't attached,
 *   and cells get `ctx.stale` to disable their actions, so nothing can be
 *   selected or changed from a result that is no longer the one asked for.
 *   A selection already made stays (cross-page selection within the same
 *   filters), and so does the BulkBar.
 * - `sortOptions` adds a Sort select where `mobileRow` takes over (phones
 *   have no column headers to click).
 * - `rowEvents` spreads handlers on each row (table row and phone item):
 *   `rowMenuOpeners` for a RowMenu in the row.
 * - The table (and the phone list) is focusable with tabIndex -1
 *   (`data-table-home`): where focus goes when a control in it vanishes
 *   (`tableHome` in bulk-bar.tsx; ConfirmDialog `returnFocus`).
 *
 *   <ListTable label="Runs" columns={columns} rows={page.items} getRowId={(r) => r.id}
 *     rowHref={(r) => `/jobs/${r.id}`} sort={sort} onSortChange={setSort}
 *     loading={poll.initial} empty={<NoMatches what="jobs" />}
 *     footer={<Pager … />} />
 */
export function ListTable<T>({
  label,
  columns,
  rows,
  getRowId,
  rowHref,
  rowLabel,
  sort,
  onSortChange,
  loading = false,
  empty,
  mobileRow,
  multiline = false,
  footer,
  skeletonClassName = "h-6",
  columnsKey,
  defaultHidden,
  toolbar,
  selection,
  bulkActions,
  selectionNoun,
  selectLabel,
  bulkBusy = false,
  sortOptions,
  rowEvents,
  stale = false,
  id,
  className,
}: {
  /** The table's accessible name. */
  label: string
  /** On the root (`data-slot="list-table"`): find it for `tableHome` and
   *  `afterPageChange`. */
  id?: string
  /** A bulk action is running (`useBulkRunner().busy`): the bar is busy. */
  bulkBusy?: boolean
  /** The phone Sort select's choices (`sort` values, e.g. "-sessions"). */
  sortOptions?: { value: string; label: string }[]
  /** The rows are a previous query's answer (see above); default false. */
  stale?: boolean
  /** Handlers for each row, e.g. `rowMenuOpeners(...)`; not attached while `stale`. */
  rowEvents?: (
    row: T
  ) => Pick<React.HTMLAttributes<HTMLElement>, "onContextMenu" | "onKeyDown">
  columns: ListColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string
  rowHref?: (row: T) => string
  /** The row link's accessible name ("Open invoice 2041"); default "Open row". */
  rowLabel?: (row: T) => string
  sort?: string
  onSortChange?: (sort: string) => void
  loading?: boolean
  empty: React.ReactNode
  mobileRow?: (row: T) => React.ReactNode
  /** Rows run over several lines: top-align every cell (DESIGN.md › Alignment). */
  multiline?: boolean
  /** Under the table: a Pager. */
  footer?: React.ReactNode
  /** The skeleton bar inside each skeleton row: give it the loaded row's
   *  content height (`h-6` = a 44px row; two-line rows `h-9`). */
  skeletonClassName?: string
  /** Remember the Columns menu's choice under this key (and show the menu). */
  columnsKey?: string
  defaultHidden?: readonly string[]
  /** The toolbar's left side: filters, search. */
  toolbar?: React.ReactNode
  selection?: RowSelection
  bulkActions?: (
    ids: readonly string[],
    /** `offPage`: the selected ids not on this page (name them in the confirm). */
    context: BulkContext
  ) => React.ReactNode
  selectionNoun?: { one: string; other: string }
  /** The row checkbox's name ("Select invoice 2041"); default "Select row". */
  selectLabel?: (row: T) => string
  className?: string
}) {
  const options = useMemo(() => listColumnOptions(columns), [columns])
  const visibility = useColumnVisibility(
    columnsKey ?? null,
    options,
    defaultHidden
  )
  const shown = useMemo(
    () => columns.filter((column) => !visibility.hidden.has(column.id)),
    [columns, visibility.hidden]
  )
  const pageIds = useMemo(() => rows.map(getRowId), [rows, getRowId])
  // Selected rows out of sight (other pages): counted in the BulkBar and
  // handed to bulkActions, so the confirm can say the action reaches them.
  const offPageIds = selection ? offPage(selection.ids, pageIds) : []
  // Data-supplied: a row whose href is off-site or malformed stays unlinked.
  const hrefs = rows.map((row) =>
    rowHref ? safeHref(rowHref(row)) : undefined
  )
  const showSkeleton = loading && rows.length === 0
  // Stale rows under a pending answer: dimmed and busy, never passed off as
  // the new result.
  const refreshing = loading && rows.length > 0
  const root = useRef<HTMLDivElement>(null)
  // An empty result is a message, not a table with no rows under a header.
  const showHeader = showSkeleton || rows.length > 0
  const span = shown.length + (selection ? 1 : 0)
  // The row link lives in the first column that is never hidden, so it is
  // there at every width (a `hidden md:table-cell` column would hide it).
  const linkColumn = Math.max(
    0,
    shown.findIndex((c) => !/(^|\s)hidden(\s|$)/.test(c.className ?? ""))
  )

  return (
    <div
      ref={root}
      id={id}
      data-slot="list-table"
      className={cn("grid min-w-0 gap-3", className)}
      onKeyDown={(event) => {
        // Esc clears the selection from anywhere in the table or the bar,
        // unless something inside used it (a search box, an open menu in a
        // portal, which isn't inside this element).
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          !selection?.count ||
          !root.current?.contains(event.target as Node) ||
          (event.target as HTMLElement).closest("input,textarea")
        )
          return
        event.preventDefault()
        selection.clear()
      }}
    >
      {toolbar || columnsKey || (mobileRow && sortOptions && onSortChange) ? (
        <TableToolbar
          visibility={columnsKey ? visibility : undefined}
          menuClassName={mobileRow ? "max-sm:hidden" : undefined}
        >
          {toolbar}
          {mobileRow && sortOptions && onSortChange ? (
            <MobileSort
              className="sm:hidden"
              options={sortOptions}
              value={sort}
              onChange={onSortChange}
            />
          ) : null}
        </TableToolbar>
      ) : null}
      <div
        className={cn(
          // clip, not hidden: not a scroll container, so nothing (find in
          // page, scrollIntoView) can scroll the rows inside the frame.
          // min-w-0: a grid item otherwise grows to the table's
          // min-content and pushes the page sideways; the table scrolls in
          // its own named region instead (DESIGN.md §5 Scale).
          "min-w-0 overflow-clip surface",
          mobileRow && "max-sm:hidden"
        )}
      >
        <Table
          aria-label={label}
          aria-busy={refreshing || undefined}
          tabIndex={-1}
          data-table-home=""
          className="outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          {showHeader ? (
            <TableHeader>
              <TableRow>
                {selection ? (
                  <SelectHead
                    selection={selection}
                    pageIds={pageIds}
                    disabled={stale}
                  />
                ) : null}
                {shown.map((column) => (
                  <SortHead
                    key={column.id}
                    sorted={
                      column.sort && sort === column.sort
                        ? "asc"
                        : column.sort && sort === `-${column.sort}`
                          ? "desc"
                          : null
                    }
                    align={column.align}
                    className={column.className}
                    onSort={
                      column.sort && onSortChange
                        ? () =>
                            onSortChange(
                              nextSort(
                                sort,
                                column.sort!,
                                column.sortFirst ?? "asc"
                              )
                            )
                        : undefined
                    }
                  >
                    {column.header}
                  </SortHead>
                ))}
              </TableRow>
            </TableHeader>
          ) : null}
          <TableBody
            aria-busy={loading || undefined}
            className={cn("transition-opacity", refreshing && "opacity-50")}
          >
            {showSkeleton ? (
              Array.from({ length: 8 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={span}>
                    <Skeleton className={cn("w-full", skeletonClassName)} />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row, index) => (
                <TableRow
                  key={pageIds[index]}
                  {...(stale ? undefined : rowEvents?.(row))}
                  data-state={
                    selection?.isSelected(pageIds[index])
                      ? "selected"
                      : undefined
                  }
                  // Top-aligned lines: no optical centring (kit.css).
                  data-multiline={multiline || undefined}
                  className={cn(
                    hrefs[index] && "row-host",
                    multiline && "[&>td]:align-top [&>td]:leading-6"
                  )}
                >
                  {selection ? (
                    <SelectCell
                      selection={selection}
                      id={pageIds[index]}
                      order={pageIds}
                      label={selectLabel?.(row) ?? "Select row"}
                      disabled={stale}
                    />
                  ) : null}
                  {shown.map((column, at) => (
                    <TableCell
                      key={column.id}
                      className={cn(
                        column.align === "end" && "text-right tabular-nums",
                        column.className
                      )}
                    >
                      {hrefs[index] && at === linkColumn ? (
                        <RowLink
                          href={hrefs[index]}
                          label={rowLabel?.(row) ?? "Open row"}
                        />
                      ) : null}
                      {column.cell(row, { index, stale })}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={span}
                  className="h-28 text-center whitespace-normal text-muted-foreground"
                >
                  {empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {mobileRow ? (
        <div className={cn("min-w-0 overflow-clip surface sm:hidden")}>
          {selection && rows.length && !showSkeleton ? (
            // The phone list has no header checkbox: its own line instead.
            <label className="flex min-h-11 items-center gap-3 border-b px-4 text-sm text-muted-foreground">
              <SelectAllCheckbox
                selection={selection}
                pageIds={pageIds}
                disabled={stale}
                className="pointer-coarse:after:-inset-x-3.5 pointer-coarse:after:-inset-y-3.5"
              />
              Select all on page
            </label>
          ) : null}
          {showSkeleton ? (
            <div className="grid gap-2 p-3" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : rows.length ? (
            <ul
              aria-label={label}
              aria-busy={refreshing || undefined}
              tabIndex={-1}
              data-table-home=""
              className={cn(
                "divide-y transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                refreshing && "opacity-50"
              )}
            >
              {rows.map((row, index) => (
                <li
                  key={pageIds[index]}
                  {...(stale ? undefined : rowEvents?.(row))}
                  data-state={
                    selection?.isSelected(pageIds[index])
                      ? "selected"
                      : undefined
                  }
                  className={cn(
                    // minmax(0,1fr): a long name truncates instead of widening
                    // the track past the card (counts stay on screen).
                    "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 px-4 py-2.5 text-sm data-[state=selected]:bg-muted",
                    selection && "grid-cols-[auto_minmax(0,1fr)] gap-x-3",
                    hrefs[index] && "row-host"
                  )}
                >
                  {selection ? (
                    // The checkbox's own column, above the row link, in
                    // every line of the row.
                    <span className="row-span-full flex items-start pt-1">
                      <SelectRowCheckbox
                        selection={selection}
                        id={pageIds[index]}
                        order={pageIds}
                        label={selectLabel?.(row) ?? "Select row"}
                        disabled={stale}
                      />
                    </span>
                  ) : null}
                  {hrefs[index] ? (
                    <RowLink
                      href={hrefs[index]}
                      label={rowLabel?.(row) ?? "Open row"}
                    />
                  ) : null}
                  {selection ? (
                    <div className="grid min-w-0 gap-1">{mobileRow(row)}</div>
                  ) : (
                    mobileRow(row)
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div
              tabIndex={-1}
              data-table-home=""
              className="p-6 text-center text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {empty}
            </div>
          )}
        </div>
      ) : null}
      {footer}
      {selection && bulkActions ? (
        <BulkBar
          count={selection.count}
          noun={selectionNoun}
          onClear={selection.clear}
          offPage={offPageIds.length}
          busy={bulkBusy}
          notice={
            selection.clearedByReset ? "Selection cleared: filter changed" : ""
          }
        >
          {bulkActions(selection.ids, { offPage: offPageIds })}
        </BulkBar>
      ) : null}
    </div>
  )
}

/** The phone Sort select (no column headers to click below `sm`). */
function MobileSort({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: string; label: string }[]
  value: string | undefined
  onChange: (value: string) => void
  className?: string
}) {
  const labelId = useId()
  const current = options.find((o) => o.value === value)
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span id={labelId} className="text-xs text-muted-foreground">
        Sort
      </span>
      <Select
        value={value ?? ""}
        onValueChange={(next) => {
          if (next) onChange(String(next))
        }}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className="h-8 w-40 max-w-full pointer-coarse:h-11"
        >
          <SelectValue>
            <span className="truncate">{current?.label ?? "Custom"}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              label={option.label}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
