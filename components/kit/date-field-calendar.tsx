"use client"

// DateField's calendar, loaded on demand by date-field.tsx (react-day-picker
// stays out of the field's bundle). Keep the files together.
import { useEffect, useRef, type RefObject } from "react"
import type { Matcher } from "react-day-picker"

import { dayToFocus } from "@/components/kit/date-field-days"
import { Calendar, CalendarDayButton } from "@/components/ui/calendar"

/**
 * The calendar's day button with DOM focus following the grid's focused
 * day, so ←/→/↑/↓ move the focus (not only the ring) and Enter picks the
 * day under it. (The ui CalendarDayButton keeps a ref it never attaches.)
 */
function FocusingDayButton(
  props: React.ComponentProps<typeof CalendarDayButton>
) {
  const ref = useRef<HTMLButtonElement>(null)
  const focused = props.modifiers.focused
  useEffect(() => {
    if (focused) ref.current?.focus()
  }, [focused])
  // CalendarDayButton passes its rest props, `ref` included, to the button.
  const withRef = { ...props, ref } as typeof props
  return <CalendarDayButton {...withRef} />
}

export default function DateFieldCalendar({
  popup,
  selected,
  defaultMonth,
  disabled,
  today,
  onSelect,
}: {
  popup: RefObject<HTMLDivElement | null>
  selected: Date | undefined
  defaultMonth: Date | undefined
  disabled: Matcher[]
  today: Date | undefined
  onSelect: (date: Date | undefined) => void
}) {
  // Arrived after the popover opened (no idle moment yet): the popover's
  // initialFocus found no day, so focus the day it would have picked.
  useEffect(() => {
    const root = popup.current
    if (
      root &&
      (!root.contains(document.activeElement) ||
        document.activeElement === root)
    )
      dayToFocus(root)?.focus()
  }, [popup])
  return (
    <Calendar
      components={{ DayButton: FocusingDayButton }}
      mode="single"
      selected={selected}
      defaultMonth={defaultMonth}
      disabled={disabled}
      weekStartsOn={1}
      today={today}
      onSelect={onSelect}
    />
  )
}
