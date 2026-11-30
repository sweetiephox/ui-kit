"use client"

import { useMemo, useState } from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox"
import { cn } from "@/lib/utils"

export type SearchSelectOption = {
  value: string
  label: string
  /** A muted second line ("used by 3 projects", "extends Default"). */
  detail?: string
}

/**
 * A pick from many (DESIGN.md §5): a searchable Combobox, `h-8`, never a
 * long plain Select. The input shows the picked item while closed and is
 * the search box while open; items truncate with the full text as title.
 * The input never grows wider than its column (a 95-character option can't
 * widen a phone form).
 *
 *   <SearchSelect id="owner" options={…} value={id} onChange={setId}
 *     placeholder="Pick an owner" noun="owners" />
 */
export function SearchSelect({
  id,
  options,
  value,
  onChange,
  placeholder,
  noun = "items",
  invalid,
  describedBy,
  labelledBy,
  className,
}: {
  id?: string
  options: SearchSelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Plural noun for "No <noun> match." */
  noun?: string
  invalid?: boolean
  describedBy?: string
  labelledBy?: string
  className?: string
}) {
  const selected = options.find((o) => o.value === value) ?? null
  // `null` = the user has not typed since the popup opened: the input shows
  // the picked name and the list shows EVERY option (the picked one
  // highlighted). Only typing (reason "input-change") sets a query; Base UI
  // also writes the item's string back on pick / close / Escape, which must
  // never become a filter (or the list would open with one row).
  const [query, setQuery] = useState<string | null>(null)
  const filtered = useMemo(() => {
    const q = query?.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) =>
      `${o.label} ${o.detail ?? ""}`.toLowerCase().includes(q)
    )
  }, [options, query])
  // One item height per list (DESIGN.md §6): two-line rows when any option
  // carries a detail, so a list never mixes 32px and 48px rows.
  const twoLine = options.some((o) => o.detail)
  // The popup lines up with the whole field (input + chevron), as Select's
  // popup does with its trigger, not with the inner input.
  const anchor = useComboboxAnchor()
  return (
    <Combobox<SearchSelectOption>
      items={options}
      filteredItems={filtered}
      value={selected}
      inputValue={query ?? selected?.label ?? ""}
      onInputValueChange={(next, details) => {
        if (details.reason === "input-change") setQuery(next)
        else if (details.reason === "input-clear") setQuery("")
      }}
      onOpenChange={() => setQuery(null)}
      onValueChange={(item) => {
        setQuery(null)
        if (item) onChange(item.value)
      }}
      // The input shows the name only; the detail is a second line in the
      // list and part of the search (`filtered` above).
      itemToStringLabel={(item) => item.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
    >
      <ComboboxInput
        groupRef={anchor}
        id={id}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        title={
          selected
            ? selected.detail
              ? `${selected.label} (${selected.detail})`
              : selected.label
            : undefined
        }
        placeholder={placeholder}
        className={cn("w-full min-w-0 [&_input]:truncate", className)}
      />
      <ComboboxContent
        anchor={anchor}
        className="w-(--anchor-width) max-w-[calc(100vw-2rem)] min-w-72"
      >
        <ComboboxEmpty>No {noun} match.</ComboboxEmpty>
        <ComboboxList>
          {(item: SearchSelectOption) => (
            <ComboboxItem
              key={item.value}
              value={item}
              title={
                item.detail ? `${item.label} (${item.detail})` : item.label
              }
            >
              {/* Two-line lists keep one row height (name + detail line);
                  a name without a detail is centred in it, not top-aligned. */}
              <span
                className={cn(
                  "grid min-w-0",
                  twoLine && "min-h-9 content-center"
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.detail ? (
                  <span className="truncate text-xs text-muted-foreground">
                    {item.detail}
                  </span>
                ) : null}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
