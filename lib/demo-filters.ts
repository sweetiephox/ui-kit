/**
 * The node list's URL state, shared by the Server Component page (first
 * load) and the client view (useSearchState), so both ask the backend the
 * same question. Plain module: no "use client", importable from both.
 */
import type { NodesQuery } from "@/lib/demo-backend"

/** Every filter in the URL, with its default (left out of the URL). */
export const NODE_PARAMS = {
  q: "",
  state: "",
  region: "",
  role: "",
  expiring: "",
  /** "1": only nodes that need attention (the overview's list, the badge). */
  attention: "",
  sort: "name",
  /** 1-based page; "" is page 1. Not a filter: a new filter resets it. */
  page: "",
} as const

export type NodeParamKey = keyof typeof NODE_PARAMS
export type NodeParams = Record<NodeParamKey, string>

export const PAGE_SIZE = 25

/** From Next's `searchParams` (strings or arrays) to clean params. */
export function parseNodeParams(
  raw: Record<string, string | string[] | undefined>
): NodeParams {
  const out = { ...NODE_PARAMS } as NodeParams
  for (const key of Object.keys(NODE_PARAMS) as NodeParamKey[]) {
    const value = raw[key]
    const text = Array.isArray(value) ? value[0] : value
    if (typeof text === "string") out[key] = text
  }
  return out
}

/** A comma list param as values: "down,degraded" → ["down", "degraded"]. */
export function splitList(value: string): string[] {
  return value.split(",").filter(Boolean)
}

/** Values back to a comma list param ([] → "", the default). */
export function joinList(values: readonly string[]): string {
  return [...new Set(values)].filter(Boolean).join(",")
}

/** The page number in the URL (1 when absent or not a positive integer). */
export function pageOf(params: Pick<NodeParams, "page">): number {
  const page = Number(params.page)
  return Number.isInteger(page) && page > 1 ? page : 1
}

/** Page → the backend's cursor (`o<offset>`); null for page 1. */
export function cursorOfPage(page: number): string | null {
  return page > 1 ? `o${(page - 1) * PAGE_SIZE}` : null
}

/** A cursor (`next_cursor`, `prev_cursor`) → the page param ("" for page 1). */
export function pageOfCursor(cursor: string | null): string {
  const offset = Number(cursor?.replace(/^o/, "")) || 0
  const page = Math.floor(offset / PAGE_SIZE) + 1
  return page > 1 ? String(page) : ""
}

/**
 * The backend query. `cursor` wins when given (a pager's own state);
 * otherwise the URL's `page` picks the cursor, so `?page=2` round-trips.
 */
export function toNodesQuery(
  params: NodeParams,
  cursor: string | null
): NodesQuery {
  return {
    q: params.q || undefined,
    state: params.state || undefined,
    region: params.region || undefined,
    role: params.role || undefined,
    expiring: params.expiring || undefined,
    attention: params.attention || undefined,
    sort: params.sort,
    cursor: cursor ?? cursorOfPage(pageOf(params)) ?? undefined,
    limit: String(PAGE_SIZE),
  }
}

/** The filters as one string: a new value resets the pager and the selection. */
export function filtersKey(params: NodeParams) {
  return [
    params.q,
    params.state,
    params.region,
    params.role,
    params.expiring,
    params.attention,
  ].join("|")
}

/** The poll's key: the filters, the sort and the page. */
export function pollKey(params: NodeParams, cursor: string | null) {
  return `${filtersKey(params)}|${params.sort}|${cursor ?? cursorOfPage(pageOf(params)) ?? ""}`
}

/** How many filters are set (FilterBar's count; the sort isn't a filter). */
export function activeFilters(params: NodeParams) {
  return [
    params.q,
    params.state,
    params.region,
    params.role,
    params.expiring,
    params.attention,
  ].filter(Boolean).length
}
