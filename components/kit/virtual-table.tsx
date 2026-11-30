"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import {
  useTable,
  type RowData,
  type SortingState,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"

import {
  columnOptionsOf,
  hiddenByWidth,
  tableKit,
  visibilityState,
  type Columns,
} from "@/components/kit/data-table"
import { TableToolbar } from "@/components/kit/columns-menu"
import { RowLink } from "@/components/kit/row-link"
import {
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useColumnVisibility } from "@/hooks/use-column-visibility"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"
import { SortHead } from "@/components/kit/sort-head"
import { safeHref } from "@/lib/safe-href"

/** kit.css `--row-h` in px, for the first render (before it is measured). */
const ROW_H = 44
/** Rows drawn past each edge of the view. */
const OVERSCAN = 12

/**
 * One long client list that scrolls as a whole (10k+ rows: a log, every
 * product of a feed), drawing only the rows in view (@tanstack/react-virtual).
 * Same columns as DataTable (`Columns<T>`, tableKit), sorted and filtered in
 * the browser, no pages.
 *
 * - Fixed row geometry: every row is kit.css `--row-h` (44px), read from
 *   the table once mounted. Cells are one line
 *   (`whitespace-nowrap`, truncate long text); a two-line cell would break
 *   the maths.
 * - Its own scroller, `height` px tall, with a sticky header. The scroller
 *   is a named, focusable region, so arrow keys and Page Down scroll it.
 * - `rowHref` rows open as a whole (RowLink); ↑/↓ move between rows as in
 *   any table, and the list scrolls to keep the focused row in view (the
 *   rows past it are drawn ahead).
 * - `aria-rowcount` is the whole list (+1 for the header) and every row has
 *   its `aria-rowindex`, so a screen reader says "row 9,412 of 20,001".
 * - The server renders the first screen of rows (`initialRect`), so there is
 *   no blank frame before hydration.
 * - Not for selection or bulk actions (use DataTable or ListTable), nor for
 *   rows of uneven height.
 */
export function VirtualTable<TData extends RowData>({
  label,
  columns,
  data,
  getRowId,
  globalFilter = "",
  initialSorting = [],
  rowHref,
  rowLabel,
  height = 560,
  empty,
  columnsKey,
  defaultHidden,
  toolbar,
  className,
}: {
  /** The table's accessible name ("Feed products"). */
  label: string
  columns: Columns<TData>
  data: TData[]
  getRowId: (row: TData) => string
  globalFilter?: string
  initialSorting?: SortingState
  rowHref?: (row: TData) => string
  rowLabel?: (row: TData) => string
  /** The scroller's height in px (it never grows past the rows). */
  height?: number
  empty: React.ReactNode
  columnsKey?: string
  defaultHidden?: readonly string[]
  toolbar?: React.ReactNode
  className?: string
}) {
  const options = useMemo(() => columnOptionsOf(columns), [columns])
  const visibility = useColumnVisibility(
    columnsKey ?? null,
    options,
    defaultHidden
  )
  const columnVisibility = useMemo(
    () => visibilityState(visibility.hidden),
    [visibility.hidden]
  )
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const table = useTable({
    features: tableKit,
    data,
    columns,
    state: { sorting, globalFilter, columnVisibility },
    onSortingChange: setSorting,
    getRowId: (row) => getRowId(row),
    globalFilterFn: "includesString",
  })
  // Sorted and filtered, never paged (tableKit registers pagination, so the
  // pre-pagination model is the whole list).
  const rows = table.getPrePaginatedRowModel().rows
  const span = table.getVisibleLeafColumns().length

  const scroller = useRef<HTMLDivElement>(null)
  const [rowHeight, setRowHeight] = useState(ROW_H)
  // The row height from kit.css (`--row-h`, in rem), so a theme change of
  // the token is followed. Read once, before paint.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const value = getComputedStyle(el).getPropertyValue("--row-h").trim()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const px = value.endsWith("rem")
      ? parseFloat(value) * rem
      : parseFloat(value)
    if (Number.isFinite(px) && px > 0) setRowHeight(px)
  }, [])

  // The virtualizer is a mutable instance read fresh every render; this
  // component is not compiler-memoized (no reactCompiler in next.config), so
  // the rule's warning about stale memoized results does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library -- see above
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: OVERSCAN,
    // Server render: the first screen of rows.
    initialRect: { width: 0, height },
    // The header is sticky over the rows: keep focused rows clear of it.
    scrollPaddingStart: 36,
    // React 19: no flushSync from inside a scroll handler.
    useFlushSync: false,
  })
  const items = virtualizer.getVirtualItems()

  // ↑/↓ past the drawn rows: RowLink moves focus among the rows in the DOM;
  // when the next one isn't drawn yet it lets the key through, and we
  // scroll to it and focus it once it is.
  const pendingFocus = useRef<number | null>(null)
  useEffect(() => {
    const index = pendingFocus.current
    if (index === null) return
    const link = scroller.current?.querySelector<HTMLElement>(
      `tr[aria-rowindex="${index + 2}"] [data-row-link]`
    )
    if (!link) return
    pendingFocus.current = null
    link.focus({ preventScroll: true })
  })
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    const target = event.target as HTMLElement
    if (!target.matches("[data-row-link]")) return
    const at = Number(target.closest("tr")?.getAttribute("aria-rowindex")) - 2
    const next = at + (event.key === "ArrowDown" ? 1 : -1)
    if (!Number.isInteger(next) || next < 0 || next >= rows.length) return
    event.preventDefault()
    pendingFocus.current = next
    virtualizer.scrollToIndex(next, { align: "auto" })
  }
  const before = items.length ? items[0].start : 0
  const after = items.length
    ? virtualizer.getTotalSize() - items[items.length - 1].end
    : 0

  return (
    <div className={cn("grid min-w-0 gap-3", className)}>
      {toolbar || columnsKey ? (
        <TableToolbar visibility={columnsKey ? visibility : undefined}>
          {toolbar}
        </TableToolbar>
      ) : null}
      <div
        ref={scroller}
        onKeyDown={onKeyDown}
        role="region"
        aria-label={`${label}, ${num(rows.length)} rows, scrolls`}
        tabIndex={0}
        style={{ maxHeight: height }}
        className="min-w-0 overflow-auto surface outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {/* A bare <table>: ui/Table wraps it in its own sideways scroller,
            which would stop the header sticking to this one. */}
        <table
          data-slot="table"
          aria-label={label}
          aria-rowcount={rows.length + 1}
          className="w-full caption-bottom text-sm"
        >
          <TableHeader className="sticky top-0 z-10 bg-background shadow-[inset_0_-1px_0_var(--border)]">
            {table.getHeaderGroups().map((group) => (
              <TableRow
                key={group.id}
                aria-rowindex={1}
                className="border-b-0 bg-muted/50 hover:bg-muted/50"
              >
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta
                  return (
                    <SortHead
                      key={header.id}
                      sorted={header.column.getIsSorted()}
                      align={meta?.align}
                      className={meta?.className}
                      onSort={
                        !header.isPlaceholder && header.column.getCanSort()
                          ? header.column.getToggleSortingHandler()
                          : undefined
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <table.FlexRender header={header} />
                      )}
                    </SortHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={span}
                  className="h-28 text-center whitespace-normal text-muted-foreground"
                >
                  {empty}
                </TableCell>
              </TableRow>
            ) : null}
            {/* Spacers keep the scroll height of the whole list. They are
                not row-hosts, so ↑/↓ skip them. */}
            {before > 0 ? (
              <tr aria-hidden>
                <td colSpan={span} style={{ height: before }} />
              </tr>
            ) : null}
            {items.map((item) => {
              const row = rows[item.index]
              if (!row) return null
              const cells = row.getVisibleCells()
              const linkAt = Math.max(
                0,
                cells.findIndex(
                  (cell) =>
                    !hiddenByWidth(cell.column.columnDef.meta?.className)
                )
              )
              // Data-supplied: an off-site href leaves the row unlinked.
              const href = rowHref ? safeHref(rowHref(row.original)) : undefined
              return (
                <TableRow
                  key={item.key.toString()}
                  aria-rowindex={item.index + 2}
                  style={{ height: rowHeight }}
                  className={cn(href && "row-host")}
                >
                  {cells.map((cell, at) => {
                    const meta = cell.column.columnDef.meta
                    return (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          "whitespace-nowrap",
                          meta?.align === "end" && "text-right tabular-nums",
                          meta?.className
                        )}
                      >
                        {href && at === linkAt ? (
                          <RowLink
                            href={href}
                            label={rowLabel?.(row.original) ?? "Open row"}
                          />
                        ) : null}
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
            {after > 0 ? (
              <tr aria-hidden>
                <td colSpan={span} style={{ height: after }} />
              </tr>
            ) : null}
          </TableBody>
        </table>
      </div>
    </div>
  )
}
