// Day strings and focus for DateField (date-field.tsx) and its lazily loaded
// calendar (date-field-calendar.tsx), shared by both without pulling the
// calendar into the field's bundle.

/**
 * The year, month (1–12) and day of a real calendar day written exactly
 * `YYYY-MM-DD`, else null: no trailing text, and no day the calendar lacks
 * (`2026-02-31` would otherwise roll into March). Shared with lib/schedule.ts.
 */
export function dayParts(
  value: string | null | undefined
): [year: number, month: number, day: number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "")
  if (!m) return null
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCFullYear(year) // Date.UTC maps years 0–99 to 1900–1999
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return null
  return [year, month, day]
}

/** "2026-11-03" (UTC) ↔ the calendar's local-midnight Date of that day. */
export function parseDay(value: string | null | undefined): Date | undefined {
  const parts = dayParts(value)
  if (!parts) return undefined
  const date = new Date(parts[0], parts[1] - 1, parts[2])
  date.setFullYear(parts[0]) // years 0–99 too
  return date
}
export function formatDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
/** The picked day's button, else today's, else the first enabled day. */
export function dayToFocus(popup: HTMLElement | null): HTMLElement | null {
  if (!popup) return null
  return (
    popup.querySelector<HTMLElement>("[data-selected-single=true]") ??
    popup.querySelector<HTMLElement>(
      "[data-today] button, .rdp-today button"
    ) ??
    popup.querySelector<HTMLElement>("[data-day]:not([disabled])")
  )
}
