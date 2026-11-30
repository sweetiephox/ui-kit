"use client"

import { useEffect, useId, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { CalendarIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { formBarPadding } from "@/components/kit/form-bar"
import {
  dayToFocus,
  formatDay,
  parseDay,
} from "@/components/kit/date-field-days"

const loadCalendar = () => import("./date-field-calendar")
/**
 * react-day-picker (~30 kB gzipped) loads on demand: when the browser is
 * idle after a DateField mounts, or on hover / focus of its trigger.
 */
const DayCalendar = dynamic(loadCalendar, { ssr: false })

/** "5 Dec 2026": never the ambiguous 05/12 an OS date input shows. */
function longDay(value: string): string {
  const date = parseDay(value)
  return date
    ? date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : ""
}

/**
 * THE date picker (DESIGN.md §6 Dropdowns): an `h-8` outline trigger with the
 * day ("5 Dec 2026") that opens the shared Calendar in a popover. Never an
 * `<input type="date">` (its picker is the OS's). Values are UTC calendar
 * days, `"YYYY-MM-DD"` (the same string the old date input used), `""` = none.
 */
export function DateField({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a day",
  today,
  size = "default",
  "aria-label": ariaLabel,
  labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  /** Earliest pickable day, `"YYYY-MM-DD"`. */
  min?: string
  max?: string
  placeholder?: string
  /** The day marked as today, `"YYYY-MM-DD"` (the server's `now`, never the browser's guess); default the picked day. */
  today?: string
  size?: "default" | "sm"
  "aria-label"?: string
  labelledBy?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const popup = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500))
    const handle = idle(() => void loadCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])
  const selected = parseDay(value)
  const from = parseDay(min)
  const to = parseDay(max)
  const disabled = [
    ...(from ? [{ before: from }] : []),
    ...(to ? [{ after: to }] : []),
  ]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            size={size}
            aria-label={
              ariaLabel
                ? `${ariaLabel}: ${value ? longDay(value) : "none"}`
                : undefined
            }
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            onPointerEnter={() => void loadCalendar()}
            onFocus={() => void loadCalendar()}
            className={cn(
              "justify-start text-base font-normal tabular-nums md:text-sm",
              !value && "text-muted-foreground",
              className
            )}
          />
        }
      >
        <CalendarIcon data-icon="inline-start" />
        <span className="truncate">{value ? longDay(value) : placeholder}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        // Never under the sticky save bar (it flips above the field).
        collisionPadding={open ? formBarPadding() : 8}
        className="w-auto p-0"
        ref={popup}
        // Opens on the picked day (or today), not on "Previous month".
        initialFocus={() => dayToFocus(popup.current)}
      >
        <DayCalendar
          popup={popup}
          selected={selected}
          defaultMonth={selected ?? from}
          disabled={disabled}
          today={parseDay(today) ?? selected ?? from}
          onSelect={(date: Date | undefined) => {
            if (!date) return
            onChange(formatDay(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** 24-hour "HH:MM". */
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

/**
 * A UTC day + time: `DateField` and a 5-character `HH:MM` text input, one
 * row, both the same height. Value `"YYYY-MM-DDTHH:MM"` (the old
 * datetime-local format), `""` = none. An unfinished time keeps the last
 * valid value until it parses; leaving the field with a time that doesn't
 * parse ("25:61") keeps the text and says so under the row. A valid time
 * typed before any day is kept (and said to be waiting) until a day is
 * picked, which then gets that time instead of `defaultTime`.
 */
export function DateTimeField({
  id,
  value,
  onChange,
  label,
  defaultTime = "00:00",
  size = "default",
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  title,
  className,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  /** Accessible name of the pair ("From (UTC)"). */
  label: string
  /** The time a freshly picked day gets. */
  defaultTime?: string
  size?: "default" | "sm"
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  title?: string
  className?: string
}) {
  const day = value.slice(0, 10)
  const time = value.length >= 16 ? value.slice(11, 16) : ""
  const [draft, setDraft] = useState<string | null>(null)
  /** A time that doesn't parse, after the reader left the field. */
  const [timeError, setTimeError] = useState(false)
  const errorId = useId()
  // A valid time with no day to go with yet: kept for the day pick.
  const pending = !day && draft !== null && TIME.test(draft) ? draft : null
  const timeDescribedBy =
    [describedBy, timeError || pending ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined
  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <div
        role="group"
        aria-label={label}
        title={title}
        className="flex min-w-0 items-center gap-1"
      >
        <DateField
          id={id}
          value={day}
          size={size}
          aria-label={`${label} day`}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          placeholder="Day"
          onChange={(next) => {
            setDraft(null)
            setTimeError(false)
            onChange(`${next}T${pending ?? (time || defaultTime)}`)
          }}
          className="w-36"
        />
        <Input
          aria-label={`${label} time, HH:MM`}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={5}
          placeholder="HH:MM"
          value={draft ?? time}
          aria-describedby={timeDescribedBy}
          aria-invalid={invalid || timeError || undefined}
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            if (TIME.test(text) && day) {
              setDraft(null)
              setTimeError(false)
              onChange(`${day}T${text}`)
            } else if (timeError && TIME.test(text)) setTimeError(false)
          }}
          onBlur={() => {
            // Empty: back to the value. Anything else that doesn't parse stays
            // as typed, with the reason, instead of silently reverting.
            if (draft === null || draft === "") {
              setDraft(null)
              setTimeError(false)
            } else if (!TIME.test(draft)) setTimeError(true)
            // No day yet: keep the time for when one is picked.
            else if (day) setDraft(null)
          }}
          className={cn(
            "w-18 tabular-nums md:w-16",
            size === "sm" ? "h-7" : "h-8"
          )}
        />
      </div>
      {timeError ? (
        <p id={errorId} className="text-xs text-danger-fg">
          A time from 00:00 to 23:59; {time || defaultTime} is still set.
        </p>
      ) : pending ? (
        <p id={errorId} className="text-xs text-muted-foreground">
          Pick a day to go with {pending}.
        </p>
      ) : null}
    </div>
  )
}
