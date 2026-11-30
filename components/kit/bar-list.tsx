import { cn } from "@/lib/utils"

export type Bar = {
  key: string
  label: string
  /** 0..1, the bar's length (share of the largest, or of a total). */
  share: number
  /** The figure at the row's end, already formatted. */
  value: React.ReactNode
}

/**
 * Horizontal bars for a ranked breakdown (time per step, requests per
 * route, storage per bucket). It sizes by its own width, not the window's
 * (a container query), so it works in a 260px card on a wide screen:
 * - under 28rem wide: label and value on one line, the bar under them;
 * - from 28rem: one row each, label (up to 10rem) · bar · value, the
 *   columns shared by every row (subgrid), so the bars start and end
 *   together and the value column is as wide as the widest value.
 * Bars are grey: the label and value carry the meaning, the bar the
 * proportion. A non-zero share is drawn at least 2 % long, so it never
 * looks like none. Values never truncate; a long label does (its tooltip
 * is the whole label).
 *
 *   <h3 id="time-per-step">Time per step</h3>
 *   <BarList labelledBy="time-per-step" bars={steps.map(…)} />
 */
export function BarList({
  bars,
  labelledBy,
  className,
}: {
  bars: readonly Bar[]
  /** The id of the heading that names the list. */
  labelledBy: string
  className?: string
}) {
  return (
    <div className={cn("@container min-w-0", className)}>
      <ul
        aria-labelledby={labelledBy}
        className="grid gap-2 @md:grid-cols-[minmax(0,10rem)_minmax(4rem,1fr)_auto] @md:gap-x-3"
      >
        {bars.map((bar) => (
          <li
            key={bar.key}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm @md:col-span-3 @md:grid-cols-subgrid"
          >
            <span className="truncate" title={bar.label}>
              {bar.label}
            </span>
            <span className="text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums @md:order-last">
              {bar.value}
            </span>
            <span
              aria-hidden
              className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted @md:col-span-1"
            >
              <span
                className="block h-full origin-left rounded-full bg-muted-foreground/60"
                style={{ transform: `scaleX(${barScale(bar.share)})` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A share as the bar's scaleX: clamped to 0..1, non-zero at least 0.02. */
export function barScale(share: number): number {
  if (!(share > 0)) return 0
  return Math.max(Math.min(share, 1), 0.02)
}
