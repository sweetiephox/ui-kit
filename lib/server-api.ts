import "server-only"

import {
  ApiError,
  backendUrl,
  formatDetail,
  type RequestOptions,
} from "@/lib/api"
import { kitConfig } from "@/kit.config"

/**
 * Fetching from the backend in Server Components and route handlers: same
 * BACKEND_URL / BACKEND_TOKEN as the /api proxy, always fresh (no cache),
 * errors as ApiError so pages can `notFound()` on a 404.
 *
 *   const node = await backend<FleetNode>(`/nodes/${segment(name)}`)
 *
 * It is a `Fetcher` (lib/api.ts), so `createApi(backend)` gives Server
 * Components the same typed client the browser builds over `request`.
 * `timeoutMs` overrides the default, the panel's `kitConfig.apiTimeoutMs` (30 s
 * when unset), the same budget the /api proxy gives the browser.
 *
 * `path` must start with `/` and stays under BACKEND_URL: the URL is parsed,
 * not concatenated, so `@evil.example/x` or `/../x` can't send the token
 * elsewhere. Build paths with `segment()` for any value from input.
 *
 * It sends no operator identity. When the backend needs to know who asked,
 * pass it: `headers: { [OPERATOR_HEADER]: (await getOperator()) ?? "" }`
 * (lib/operator.ts); that makes the page dynamic.
 */
export async function backend<T>(
  path: string,
  options?: RequestOptions
): Promise<T> {
  const { timeoutMs = kitConfig.apiTimeoutMs ?? 30_000, ...init } =
    options ?? {}
  const base = process.env.BACKEND_URL
  if (!base) throw new ApiError(503, "BACKEND_URL is not set for this panel.")

  const url = backendUrl(base, path)

  const headers = new Headers(init.headers)
  if (process.env.BACKEND_TOKEN) {
    headers.set("authorization", `Bearer ${process.env.BACKEND_TOKEN}`)
  }
  if (typeof init.body === "string" && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(url, {
      cache: "no-store",
      ...init,
      headers,
      signal: init.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new ApiError(502, "The backend is unreachable.")
  }

  if (!response.ok) {
    let detail: unknown
    try {
      detail = (await response.json()).detail
    } catch {
      // Not JSON.
    }
    throw new ApiError(
      response.status,
      formatDetail(detail, `${response.status} ${response.statusText}`.trim()),
      detail
    )
  }
  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/**
 * A server read with the time it answered, to seed `useLive` (`initial`,
 * `initialAt`): the client reads again at once when Next brings the page back
 * from its cache later, instead of showing the old seed as fresh.
 *
 *   const { data: nodes, at } = await withReadTime(api.nodes())
 *   return <NodeList initial={nodes} initialAt={at} />
 */
export async function withReadTime<T>(
  read: Promise<T>
): Promise<{ data: T; at: number }> {
  const data = await read
  return { data, at: Date.now() }
}
