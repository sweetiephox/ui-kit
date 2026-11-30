import { useId } from "react"

import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Usage against a ceiling: in-flight vs concurrency limit, pool size vs
 * target, a stability score. The bar is the point; a number alone does not
 * say how close to saturated it is.
 */
export function Meter({
  label,
  value,
  max,
  /** Fraction of `max` from which the bar turns warn. */
  warnAt = 1,
  format = (n: number) => num(n),
  note,
  className,
}: {
  label: React.ReactNode
  value: number
  max: number
  warnAt?: number
  format?: (n: number) => string
  note?: React.ReactNode
  className?: string
}) {
  const id = useId()
  const fraction = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const hot = max > 0 && value / max >= warnAt
  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span id={id} className="truncate">
          {label}
        </span>
        <span className="shrink-0 tabular-nums">
          <span className={cn(hot && "font-medium text-warn-fg")}>
            {format(value)}
          </span>
          <span className="text-muted-foreground">/{format(max)}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(Math.max(value, 0), max)}
        aria-labelledby={id}
        aria-valuetext={`${format(value)} of ${format(max)}`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full origin-left rounded-full transition-transform",
            hot ? "bg-warn" : "bg-primary"
          )}
          // A floor keeps a non-zero value visible.
          style={{
            transform: `scaleX(${value > 0 ? Math.max(fraction, 0.04) : 0})`,
          }}
        />
      </div>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )
}
