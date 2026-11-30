"use client"

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * "‹ Newer   1–50 of 199   Older ›" for cursor-paged lists. Pair with
 * useCursorPager (hooks/use-cursor-pager.ts), or a page in the URL. Hidden
 * when everything fits.
 *
 * - The labels follow the sort: `labels="time"` (the default), "Newer /
 *   Older", only for a list sorted newest first; any other order (by name,
 *   state, load, or oldest first) passes `labels="sequence"`: "Previous /
 *   Next". `prevLabel` / `nextLabel` override either.
 * - A page past the end (a shared stale URL, the last row of the last page
 *   deleted) says "No rows on this page · 135 total", never an impossible
 *   range; the page itself should offer a way back (DESIGN.md §14).
 * - `compact`: icon buttons and the range, for the table's toolbar, so the
 *   keyboard reaches the pager before the rows (the bottom one is a page of
 *   Tabs away). It has no live region; the bottom one announces the range.
 * - The buttons are `aria-disabled` at the ends, never `disabled`: the last
 *   Next keeps focus instead of dropping it to <body>.
 * - Call `afterPageChange(table root)` when the page changes: it scrolls the
 *   table's top into view and carries focus from the bottom pager to the top one.
 */
export function Pager({
  total,
  offset,
  count,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  labels = "time",
  prevLabel = labels === "sequence" ? "Previous" : "Newer",
  nextLabel = labels === "sequence" ? "Next" : "Older",
  compact = false,
  label = compact ? "Pages, top" : "Pages",
  className,
}: {
  total: number
  /** Rows before this page. */
  offset: number
  /** Rows on this page. */
  count: number
  hasPrev: boolean
  hasNext: boolean
  onPrev: () => void
  onNext: () => void
  /** The buttons' wording: "time" (default) Newer / Older for a list newest
   *  first; "sequence" Previous / Next for every other order. */
  labels?: "time" | "sequence"
  prevLabel?: string
  nextLabel?: string
  /** The toolbar variant: icon buttons named by the labels. */
  compact?: boolean
  /** The nav's accessible name (two pagers on a page need two names). */
  label?: string
  className?: string
}) {
  if (!hasPrev && !hasNext) return null
  const range = pagerRange(total, offset, count)
  return (
    <nav
      aria-label={label}
      data-pager={compact ? "top" : "bottom"}
      className={cn(
        compact
          ? "flex items-center gap-1 text-xs text-muted-foreground"
          : // ml-auto: when it wraps under the count it still ends at the
            // table's right edge; phones spread it over the whole width.
            "ml-auto flex items-center justify-end gap-2 text-xs text-muted-foreground max-sm:w-full max-sm:justify-between",
        className
      )}
    >
      <Button
        variant="outline"
        size={compact ? "icon-sm" : "sm"}
        data-pager-prev=""
        aria-label={compact ? prevLabel : undefined}
        aria-disabled={!hasPrev || undefined}
        onClick={() => {
          if (hasPrev) onPrev()
        }}
      >
        <ChevronLeftIcon
          data-icon={compact ? undefined : "inline-start"}
          aria-hidden
        />
        {compact ? null : prevLabel}
      </Button>
      <span
        className={cn(
          "text-center tabular-nums",
          compact ? "px-1" : "min-w-24"
        )}
        aria-live={compact ? undefined : "polite"}
      >
        {range}
      </span>
      <Button
        variant="outline"
        size={compact ? "icon-sm" : "sm"}
        data-pager-next=""
        aria-label={compact ? nextLabel : undefined}
        aria-disabled={!hasNext || undefined}
        onClick={() => {
          if (hasNext) onNext()
        }}
      >
        {compact ? null : nextLabel}
        <ChevronRightIcon
          data-icon={compact ? undefined : "inline-end"}
          aria-hidden
        />
      </Button>
    </nav>
  )
}

/** "26–50 of 135"; "No rows on this page · 135 total" for a page past the end. */
export function pagerRange(total: number, offset: number, count: number) {
  if (count <= 0) return `No rows on this page · ${num(total)} total`
  return `${num(offset + 1)}–${num(offset + count)} of ${num(total)}`
}

/**
 * After a page change: scroll the table's top into view when it is above
 * the screen (the bottom pager left the reader at the end of the old page),
 * and move focus from the bottom pager's button to the same button of the
 * top one, so the next press pages again with the rows in sight.
 */
export function afterPageChange(root: HTMLElement | null) {
  if (!root) return
  const active = document.activeElement
  const fromBottom = active?.closest("[data-pager=bottom]")
  if (root.getBoundingClientRect().top < 0)
    root.scrollIntoView({ block: "start" })
  if (!fromBottom) return
  const which = active?.hasAttribute("data-pager-next") ? "next" : "prev"
  root
    .querySelector<HTMLElement>(`[data-pager=top] [data-pager-${which}]`)
    ?.focus({ preventScroll: true })
}
