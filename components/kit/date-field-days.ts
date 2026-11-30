// Day strings and focus for DateField (date-field.tsx) and its lazily loaded
// calendar (date-field-calendar.tsx), shared by both without pulling the
// calendar into the field's bundle.

/** "2026-11-03" (UTC) ↔ the calendar's local-midnight Date of that day. */
export function parseDay(value: string | null | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!m) return undefined
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}
export function formatDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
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
