"use client"

import { TONE_DOT, type Tone } from "@/components/kit/status-badge"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * The filter chip's look (`h-7 rounded-4xl text-xs`), for any toggle chip:
 * FilterChips, preset rows (expiry, days back). Selected = the amber
 * selection tint (DESIGN.md: primary marks selection).
 */
export const FILTER_CHIP =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-4xl border px-2.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40"
export const FILTER_CHIP_SELECTED =
  "border-primary/60 bg-primary/15 text-foreground"
export const FILTER_CHIP_IDLE =
  "bg-background text-muted-foreground hover:text-foreground dark:border-input dark:bg-input/30"

export type Chip<T extends string> = {
  value: T
  label: string
  /** Facet count; leave it out while counts are unknown (first load failed). */
  count?: number
  tone?: Tone
}

type Single<T extends string> = {
  multiple?: false
  value: T
  onChange: (value: T) => void
}
type Multiple<T extends string> = {
  /** Several chips at once ("down" and "degraded"); the `""` chip is "All". */
  multiple: true
  value: readonly T[]
  onChange: (value: T[]) => void
}

/**
 * Filter a list by state, with the count of each state on the chip, so the
 * filter doubles as a summary. "All" is a chip too.
 *
 * - One chip at a time by default.
 * - `multiple`: chips toggle, so "down" and "degraded" can be on together
 *   (a comma list in the URL: `state=down,degraded`); the chip whose value
 *   is `""` means "all" and clears the others.
 * - A chip with count 0 is disabled unless it is on (so it can be turned
 *   off); a chip without a count (unknown) never is.
 */
export function FilterChips<T extends string>({
  chips,
  label = "Filter by state",
  className,
  ...mode
}: {
  chips: Chip<T>[]
  label?: string
  className?: string
} & (Single<T> | Multiple<T>)) {
  const isOn = (chip: Chip<T>) =>
    mode.multiple
      ? chip.value === ""
        ? mode.value.length === 0
        : mode.value.includes(chip.value)
      : chip.value === mode.value
  const press = (chip: Chip<T>) => {
    if (!mode.multiple) return mode.onChange(chip.value)
    if (chip.value === "") return mode.onChange([])
    mode.onChange(
      mode.value.includes(chip.value)
        ? mode.value.filter((v) => v !== chip.value)
        : [...mode.value, chip.value]
    )
  }
  return (
    <div
      role="group"
      aria-label={label}
      // The chips wrap at every width; a
      // sideways strip on phones read as clipped content.
      className={cn("flex flex-wrap gap-1.5", className)}
    >
      {chips.map((chip) => {
        const selected = isOn(chip)
        return (
          <button
            key={chip.value}
            type="button"
            aria-pressed={selected}
            disabled={chip.count === 0 && !selected}
            onClick={() => press(chip)}
            className={cn(
              FILTER_CHIP,
              selected ? FILTER_CHIP_SELECTED : FILTER_CHIP_IDLE
            )}
          >
            {chip.tone ? (
              <span
                className={cn("size-1.5 rounded-full", TONE_DOT[chip.tone])}
                aria-hidden
              />
            ) : null}
            {chip.label}
            {/* Full colour, weight sets it apart: a faded count failed 4.5:1. */}
            {chip.count !== undefined ? (
              <span className="font-normal tabular-nums">
                {num(chip.count)}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
