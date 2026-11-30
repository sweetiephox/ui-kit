"use client"

import { useContext, useId, useState } from "react"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { FadeScroll } from "@/components/kit/capped-list"
import { FilterSheetContext } from "@/components/kit/filter-bar"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

export type SelectOption = {
  value: string
  label: React.ReactNode
  /** Facet count, shown muted at the end of the item; 0 disables the option. */
  count?: number
  /** Plain text for the trigger when the label is rich. */
  text?: string
  /** Draw a rule above this option (between facet options and named ones). */
  separator?: boolean
}

/**
 * A filter select over a fixed list, with facet counts. `multiple` picks
 * several values ("Any state ▾" → "Missed, Not fired"); an empty value means
 * "any". Label it with `labelledBy` (a FilterField's `${id}-label`).
 *
 *   <MultiSelect id="state" labelledBy="state-label" placeholder="Any state" multiple
 *     options={RUN_STATES.map((s) => ({ value: s, label: RUN_STATE[s].label, count: facets.state?.[s] }))}
 *     value={states} onChange={setStates} />
 *
 * Past `searchAt` options (15) it becomes a searchable picker (DESIGN.md §5:
 * a pick from many is never a long plain list): the same h-8 trigger, a
 * search box on top, the options in a bounded FadeScroll. Options before
 * the first `separator` (the "any / none" facets) stay pinned at the top.
 * In FilterBar's phone sheet a multiple pick closes the list each time, so
 * it never hides the sheet's Clear / Done.
 */
export function MultiSelect({
  id,
  labelledBy,
  options,
  value,
  onChange,
  placeholder = "Any",
  multiple = false,
  searchAt = 15,
  noun = "options",
  className,
}: {
  /** Past this many options, a search box filters the list. */
  searchAt?: number
  /** Plural noun for the search box ("projects"). */
  noun?: string
  id?: string
  labelledBy: string
  options: SelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  multiple?: boolean
  className?: string
}) {
  const inSheet = useContext(FilterSheetContext)
  const [open, setOpen] = useState(false)
  const textOf = (v: string) => {
    const option = options.find((o) => o.value === v)
    return (
      option?.text ?? (typeof option?.label === "string" ? option.label : v)
    )
  }
  // The trigger has one width whatever is picked ("Missed, Not
  // fired" widened it and wrapped the filter row): the first pick and "+N".
  const shown =
    value.length === 0
      ? placeholder
      : value.length === 1
        ? textOf(value[0])
        : `${textOf(value[0])} +${value.length - 1}`

  if (options.length > searchAt)
    return (
      <SearchablePicker
        id={id}
        labelledBy={labelledBy}
        options={options}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        multiple={multiple}
        closeOnPick={inSheet}
        noun={noun}
        shown={shown}
        textOf={textOf}
        className={className}
      />
    )

  const items = (
    // As wide as the longest option (names can be long), never narrower than the trigger.
    <SelectContent
      align="start"
      className="w-max max-w-[min(30rem,calc(100vw-2rem))] min-w-(--anchor-width)"
    >
      {multiple ? null : (
        <SelectItem value="">
          <span className="text-muted-foreground">{placeholder}</span>
        </SelectItem>
      )}
      {options.map((option) => [
        option.separator ? (
          <SelectSeparator key={`${option.value}-rule`} />
        ) : null,
        <SelectItem
          key={option.value}
          value={option.value}
          label={textOf(option.value)}
          // Nothing to find: dimmed and not pickable (a chosen one stays
          // so it can be unpicked), like a FilterChip with count 0.
          disabled={option.count === 0 && !value.includes(option.value)}
          aria-label={
            option.count !== undefined
              ? `${textOf(option.value)}, ${num(option.count)}`
              : textOf(option.value)
          }
        >
          <span className="flex w-full items-center justify-between gap-3">
            <span className="break-words">{option.label}</span>
            {option.count !== undefined ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {num(option.count)}
              </span>
            ) : null}
          </span>
        </SelectItem>,
      ])}
    </SelectContent>
  )

  const trigger = (
    <SelectTrigger
      id={id}
      aria-labelledby={labelledBy}
      className={cn("h-8 w-40 max-w-full", className)}
      title={value.length ? value.map(textOf).join(", ") : undefined}
    >
      <SelectValue>
        <span
          className={cn(
            "truncate",
            value.length === 0 && "text-muted-foreground"
          )}
        >
          {shown}
        </span>
      </SelectValue>
    </SelectTrigger>
  )

  return multiple ? (
    <Select
      multiple
      open={open}
      onOpenChange={setOpen}
      value={value}
      onValueChange={(next) => {
        onChange((next as string[]) ?? [])
        if (inSheet) setOpen(false)
      }}
    >
      {trigger}
      {items}
    </Select>
  ) : (
    <Select
      value={value[0] ?? ""}
      onValueChange={(next) => onChange(next ? [String(next)] : [])}
    >
      {trigger}
      {items}
    </Select>
  )
}

function SearchablePicker({
  id,
  labelledBy,
  options,
  value,
  onChange,
  placeholder,
  multiple,
  closeOnPick,
  noun,
  shown,
  textOf,
  className,
}: {
  closeOnPick: boolean
  id?: string
  labelledBy: string
  options: SelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder: string
  multiple: boolean
  noun: string
  shown: string
  textOf: (value: string) => string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const listId = useId()
  const q = query.trim().toLowerCase()
  // Facets before the first separator ("Any owner") stay pinned.
  const firstRule = options.findIndex((o) => o.separator)
  const pinned = firstRule > 0 ? options.slice(0, firstRule) : []
  const rest = firstRule > 0 ? options.slice(firstRule) : options
  const matches = (o: SelectOption) =>
    !q || textOf(o.value).toLowerCase().includes(q)
  const shownRest = rest.filter(matches)

  function pick(v: string) {
    if (multiple) {
      onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
      if (closeOnPick) setOpen(false)
    } else {
      onChange(v ? [v] : [])
      setOpen(false)
    }
  }

  // ↑/↓ move between options (and from the search box into the list).
  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    const list = document.getElementById(listId)
    if (!list) return
    const all = Array.from(
      list.querySelectorAll<HTMLButtonElement>("button:not([disabled])")
    )
    if (!all.length) return
    event.preventDefault()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      event.key === "ArrowDown"
        ? all[Math.min(all.length - 1, at + 1)]
        : at <= 0
          ? null
          : all[at - 1]
    if (next) next.focus()
    else
      (
        event.currentTarget.closest(
          "[data-slot=popover-content]"
        ) as HTMLElement
      )
        ?.querySelector<HTMLInputElement>("input")
        ?.focus()
  }

  const row = (option: SelectOption) => {
    const selected = value.includes(option.value)
    const disabled = option.count === 0 && !selected
    return (
      <li key={option.value} role="presentation">
        <button
          type="button"
          role="option"
          aria-selected={selected}
          disabled={disabled}
          title={textOf(option.value)}
          onClick={() => pick(option.value)}
          className="flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50"
        >
          <CheckIcon
            className={cn("size-4 shrink-0", !selected && "invisible")}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate">{option.label}</span>
          {option.count !== undefined ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {num(option.count)}
            </span>
          ) : null}
        </button>
      </li>
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery("")
      }}
    >
      <PopoverTrigger
        id={id}
        aria-labelledby={labelledBy}
        aria-haspopup="listbox"
        title={value.length ? value.map(textOf).join(", ") : undefined}
        className={cn(
          "flex h-8 w-40 max-w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-base whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30 dark:hover:bg-input/50",
          className
        )}
      >
        <span
          className={cn(
            "min-w-0 truncate",
            value.length === 0 && "text-muted-foreground"
          )}
        >
          {shown}
        </span>
        <ChevronDownIcon
          className="pointer-events-none size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(24rem,calc(100vw-2rem))] gap-2 p-2"
        onKeyDown={onKeyDown}
      >
        <Input
          type="search"
          // The popover's one input: focus lands where typing filters.
          autoFocus
          autoComplete="off"
          spellCheck={false}
          aria-label={`Search ${noun}`}
          aria-controls={listId}
          placeholder="Part of a name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8"
        />
        <FadeScroll contain className="max-h-72" label={`All ${noun}`}>
          <ul
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-labelledby={labelledBy}
            className="grid gap-0.5"
          >
            {multiple ? null : (
              <li role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={value.length === 0}
                  onClick={() => pick("")}
                  className="flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <CheckIcon
                    className={cn(
                      "size-4 shrink-0",
                      value.length !== 0 && "invisible"
                    )}
                    aria-hidden
                  />
                  {placeholder}
                </button>
              </li>
            )}
            {pinned.map(row)}
            {pinned.length ? (
              <li role="separator" className="my-1 h-px bg-border" />
            ) : null}
            {shownRest.map(row)}
          </ul>
          {shownRest.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">
              No {noun} match.
            </p>
          ) : null}
        </FadeScroll>
      </PopoverContent>
    </Popover>
  )
}
