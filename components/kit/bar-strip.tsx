import { useId } from "react"

import { TONE_DOT, type Tone } from "@/components/kit/status-badge"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

export type Bar = {
  key: string
  value: number | null
  tone: Tone
  /**
   * The bar's whole story, in words: shown under the strip for the bar that
   * is selected (arrow keys, a tap) or hovered, and its accessible name.
   * "2026-10-09 · 12 840 items · ok".
   */
  label: string
}

/**
 * One bar per run, oldest to newest, coloured by verdict. Hand-built rather
 * than a chart library: it is the most common chart in the panels and needs
 * nothing a div can’t do.
 *
 * Scaled to the window’s peak, and the peak is printed, so the scale is never
 * something you have to hover to learn. A bar with no value (a failed probe,
 * a run that never answered) is a full-height pale bar in its tone, so "3
 * failed" is three bars you can see, never three 0px ones.
 *
 * One Tab stop for the strip; ←/→ move between bars, and the line under the
 * strip reads the selected bar's `label` (a tap selects too; hover previews).
 * The bars are a native radio group, so this works with no client script
 * and a Server Component can render it.
 */
export function BarStrip({
  bars,
  title,
  start,
  end,
  format = (n) => num(n),
  noun = "runs",
  className,
}: {
  /** Oldest first. */
  bars: Bar[]
  title?: string
  start?: string
  end?: string
  format?: (n: number) => string
  /** What one bar is, plural, for the "36 runs · peak 104" line. */
  noun?: string
  className?: string
}) {
  const name = useId()
  const peak = bars.reduce((top, bar) => Math.max(top, bar.value ?? 0), 0)

  // Only an empty window is "nothing measured". All-zero runs (30 failures in
  // a row) are the most important thing this strip can show.
  if (bars.length === 0) {
    return (
      <div className={cn("grid gap-1", className)}>
        {title ? <span className="text-xs font-medium">{title}</span> : null}
        <p className="py-6 text-center text-xs text-muted-foreground">
          Nothing measured in this window yet.
        </p>
      </div>
    )
  }

  const last = bars.length - 1
  return (
    <figure className={cn("group/strip grid min-w-0 gap-1", className)}>
      {title ? (
        <figcaption className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium">{title}</span>
          {/* The peak and its unit stay on one line ("peak 111 ms"). */}
          <span className="text-right text-xs text-muted-foreground tabular-nums">
            {bars.length} {noun} ·{" "}
            <span className="whitespace-nowrap">peak {format(peak)}</span>
          </span>
        </figcaption>
      ) : null}
      <div className="relative grid gap-1">
        <div
          role="radiogroup"
          aria-label={title ?? noun}
          className="flex h-20 min-w-0 items-end gap-px"
        >
          {bars.map((bar, index) => {
            const value = bar.value
            return (
              <label
                key={bar.key}
                className="group/bar flex h-full min-w-0.5 flex-1 items-end"
              >
                <input
                  type="radio"
                  name={name}
                  value={bar.key}
                  defaultChecked={index === last}
                  aria-label={bar.label}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className={cn(
                    "w-full rounded-t-[1px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring",
                    value === null && bar.tone === "danger"
                      ? "bg-destructive/25"
                      : TONE_DOT[bar.tone],
                    // Colour alone can’t carry a failure: it also gets a cap.
                    bar.tone === "danger" && "border-t-2 border-foreground/50",
                    // The selected bar, the one the readout describes.
                    "peer-checked:shadow-[0_2px_0_0] peer-checked:shadow-foreground"
                  )}
                  style={{
                    // No value: full height when it failed, a 2px stub otherwise.
                    height:
                      value === null
                        ? bar.tone === "danger"
                          ? "100%"
                          : "2px"
                        : `max(1px, ${peak <= 0 ? 0 : (value / peak) * 100}%)`,
                  }}
                />
                {/* The readout: the selected bar's label, or the hovered one's. */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 hidden truncate text-xs text-foreground tabular-nums group-hover/bar:visible! group-hover/bar:block group-has-[label:hover]/strip:invisible peer-checked:block"
                >
                  {bar.label}
                </span>
              </label>
            )
          })}
        </div>
        {/* Room for the readout line (the label of the selected bar). */}
        <div className="h-4" aria-hidden />
      </div>
      {start || end ? (
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{start}</span>
          <span>{end}</span>
        </div>
      ) : null}
    </figure>
  )
}

/** Every colour the strip can show, including ones absent from this window. */
export function BarLegend({
  items,
  className,
}: {
  items: { tone: Tone; label: string }[]
  className?: string
}) {
  return (
    <ul
      className={cn(
        "flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground",
        className
      )}
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            className={cn("size-2 rounded-[1px]", TONE_DOT[item.tone])}
            aria-hidden
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
