import { ChevronRightIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The disclosure row's look, for a Collapsible trigger or a <button> that
 * shows/hides a block: full width, `min-h-8`, bordered, leading chevron
 * (rotate it 90° when open), hover fill. Same as `Disclosure`'s summary.
 */
export const DISCLOSURE_ROW =
  "group flex min-h-8 w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left text-sm text-foreground transition-colors outline-none select-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50"

/**
 * A disclosure row (DESIGN.md §2): a full-width `h-8` bordered row with
 * a leading chevron that turns when open, so it reads as a control, never
 * as a line of text. Native details/summary: works without JS, keyboard and
 * screen readers get the expanded state for free.
 *
 *   <Disclosure summary="15 healthy checks">{list}</Disclosure>
 *
 * `bare`: no frame of its own (inside a card or a frame that has one); the
 * summary still has its own border.
 */
export function Disclosure({
  summary,
  meta,
  children,
  defaultOpen = false,
  className,
  contentClassName,
}: {
  summary: React.ReactNode
  /** Muted bits after the summary text (time, flags). */
  meta?: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
  className?: string
  contentClassName?: string
}) {
  return (
    <details
      open={defaultOpen}
      className={cn("group/disclosure min-w-0", className)}
    >
      <summary className="flex min-h-8 w-full cursor-pointer list-none items-center gap-x-2 gap-y-1 rounded-lg border px-2.5 py-1 text-sm transition-colors outline-none select-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open/disclosure:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
          <span className="min-w-0">{summary}</span>
          {meta ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {meta}
            </span>
          ) : null}
        </span>
      </summary>
      <div className={cn("mt-2 min-w-0", contentClassName)}>{children}</div>
    </details>
  )
}
