/**
 * Stub data for the example list, served by app/mock-backend (dev only).
 * Replace both with your real backend: point BACKEND_URL at it and delete
 * app/mock-backend and this file.
 */
import type { Item, ItemsPage, ItemsQuery, ItemState } from "./items-api"

const STATES: ItemState[] = ["active", "active", "active", "paused", "failed"]
const OWNERS = ["ops", "data", "billing", "search"]

/** Sixty fixed rows: no randomness, so every run shows the same list. */
export const ITEMS: Item[] = Array.from({ length: 60 }, (_, i) => ({
  id: `item-${String(i + 1).padStart(2, "0")}`,
  name: `item-${String(i + 1).padStart(2, "0")}`,
  state: STATES[i % STATES.length],
  owner: OWNERS[i % OWNERS.length],
  updated_at: new Date(Date.UTC(2026, 0, 1, 12, 0) - i * 47 * 60_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z"),
}))

/** What a real backend does: filter, count per state, sort, page. */
export function itemsPage(q: ItemsQuery): ItemsPage {
  const needle = q.q?.toLowerCase() ?? ""
  const matching = ITEMS.filter(
    (item) => !needle || item.name.includes(needle) || item.owner === needle
  )
  const facets: Record<string, number> = {}
  for (const item of matching)
    facets[item.state] = (facets[item.state] ?? 0) + 1
  const states = q.state ? q.state.split(",") : []
  const rows = matching.filter(
    (item) => !states.length || states.includes(item.state)
  )
  const desc = q.sort?.startsWith("-") ?? false
  const field = (q.sort?.replace(/^-/, "") ?? "name") as keyof Item
  rows.sort(
    (a, b) => String(a[field]).localeCompare(String(b[field])) * (desc ? -1 : 1)
  )
  const offset = Math.max(0, Number(q.cursor) || 0)
  const limit = Math.max(1, Number(q.limit) || 25)
  const next = offset + limit < rows.length ? String(offset + limit) : null
  return {
    items: rows.slice(offset, offset + limit),
    total: rows.length,
    next_cursor: next,
    facets: { state: facets },
  }
}
