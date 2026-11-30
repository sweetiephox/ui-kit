/**
 * The example list's typed API (bin/new-panel --example list): one factory
 * over a Fetcher, so the browser (`itemsApi`, through /api) and Server
 * Components (`serverItemsApi` in lib/items-server-api.ts, straight to
 * BACKEND_URL) share every path and type. Rename "items" to your entity,
 * or fold this into the panel's own lib/<name>-api.ts.
 *
 * Plain module, no "use client": the server page and the client view both
 * import the URL helpers below, so they ask the backend the same question.
 */
import { query, request, type Fetcher } from "@/lib/api"

export type ItemState = "active" | "paused" | "failed"

export type Item = {
  id: string
  name: string
  state: ItemState
  owner: string
  /** ISO time, UTC. */
  updated_at: string
}

/** One page of a cursor-paged list, as the backend sends it. */
export type ItemsPage = {
  items: Item[]
  total: number
  next_cursor: string | null
  /** Rows per state with every other filter applied, for the chips. */
  facets: { state: Record<string, number> }
}

export type ItemsQuery = {
  q?: string
  state?: string
  sort?: string
  cursor?: string
  limit?: string
}

export function createItemsApi(fetch: Fetcher) {
  return {
    items: (q: ItemsQuery, init?: { signal?: AbortSignal }) =>
      fetch<ItemsPage>(`/items${query(q)}`, init),
  }
}

export const itemsApi = createItemsApi(request)

// ── the URL's filters, shared by the page and the view ──────────────────

/** Every filter in the URL, with its default (left out of the URL). */
export const ITEM_PARAMS = { q: "", state: "", sort: "name" } as const
export type ItemParamKey = keyof typeof ITEM_PARAMS
export type ItemParams = Record<ItemParamKey, string>

export const PAGE_SIZE = 25

/** From Next's `searchParams` (strings or arrays) to clean params. */
export function parseItemParams(
  raw: Record<string, string | string[] | undefined>
): ItemParams {
  const out: ItemParams = { ...ITEM_PARAMS }
  for (const key of Object.keys(ITEM_PARAMS) as ItemParamKey[]) {
    const value = raw[key]
    const text = Array.isArray(value) ? value[0] : value
    if (typeof text === "string") out[key] = text
  }
  return out
}

export function toItemsQuery(
  params: ItemParams,
  cursor: string | null
): ItemsQuery {
  return {
    q: params.q || undefined,
    state: params.state || undefined,
    sort: params.sort,
    cursor: cursor ?? undefined,
    limit: String(PAGE_SIZE),
  }
}

/** The filters as one string: a new value resets the pager. */
export const filtersKey = (params: ItemParams) =>
  [params.q, params.state].join("|")

/** The poll's key: the filters, the sort and the page. */
export const pollKey = (params: ItemParams, cursor: string | null) =>
  `${filtersKey(params)}|${params.sort}|${cursor ?? ""}`
