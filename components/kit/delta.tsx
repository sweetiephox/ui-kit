import { decimal, num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * A figure against a baseline (usually the median of previous runs).
 *
 * Deliberately uncoloured: whether a tenfold jump in scraped rows is a fixed
 * sign of trouble or a quiet day depends on the metric. It states the size of the
 * move and leaves the verdict to a status badge.
 */
export function Delta({
  value,
  baseline,
  baselineLabel = "median",
  className,
}: {
  value: number | null | undefined
  baseline: number | null | undefined
  baselineLabel?: string
  className?: string
}) {
  // No baseline means too little history. That reads as "nothing to compare",
  // never as "no change".
  if (
    value === null ||
    value === undefined ||
    !baseline ||
    !Number.isFinite(value) ||
    !Number.isFinite(baseline)
  ) {
    return (
      <span
        className={cn("text-xs text-muted-foreground", className)}
        title={`no ${baselineLabel} yet`}
      >
        no {baselineLabel} yet
      </span>
    )
  }

  const ratio = value / baseline
  const change = (ratio - 1) * 100
  const flat = Math.abs(change) < 0.05
  const sign = flat ? "±" : change > 0 ? "+" : "−"
  // "+3900%" is unreadable; past tripling it switches to a factor and says so.
  const text =
    ratio >= 3
      ? `${decimal(ratio, ratio >= 10 ? 0 : 1)}× ${baselineLabel}`
      : `${sign}${decimal(Math.abs(change), flat ? 0 : 1)}% vs ${baselineLabel}`

  return (
    <span
      title={`${baselineLabel} ${num(baseline)}`}
      className={cn("text-xs text-muted-foreground tabular-nums", className)}
    >
      {text}
    </span>
  )
}
