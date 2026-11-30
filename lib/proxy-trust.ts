// No `server-only` import: node:crypto already keeps it out of client bundles,
// and the checks stay unit-testable.
import { createHash, timingSafeEqual } from "node:crypto"

/**
 * What the panel checks before it trusts a request (DESIGN.md §15).
 *
 * 1. **It came through the access proxy.** The proxy (Caddy, for example the
 *    open-source `mtls` gateway) terminates mTLS and sends
 *    `X-Proxy-Secret: <PROXY_SECRET>` with every request
 *    (`header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET}`). The panel
 *    compares it in constant time, for every rendered page (proxy.ts,
 *    `refuseUnproxied`), every `/api` call (app/api) and every server-side
 *    backend read (lib/server-api.ts). Without it, anything that can reach
 *    the panel's port (a local process, another container on the compose
 *    network) could read the panel's data with its backend credential, or
 *    send its own identity header.
 *
 *    `PROXY_SECRET` is required in production (`NODE_ENV=production`): when
 *    it is unset, the panel **fails closed** (pages and `/api` answer 503,
 *    and an error is logged once). In development (`next dev`, tests) the
 *    check is skipped. A demo that must run in production mode with no proxy
 *    (the kit's showcase, `npm run serve`) sets `KIT_DEMO_MODE=1`, which
 *    trusts any client that reaches the port and warns once; never set it in
 *    a deployment. `PROXY_SECRET`, when set, always wins.
 *
 *    `/healthz` is never checked: the container's health check calls it on
 *    127.0.0.1 without the proxy.
 * 2. **A state-changing request came from the panel's own pages** (CSRF). The
 *    client certificate is sent on cross-site requests just like a cookie, so
 *    a page on another site could otherwise POST to `/api` as the operator.
 *    Browsers mark every request with `Sec-Fetch-Site`; anything but
 *    `same-origin` is refused for non-GET/HEAD. Old browsers without it fall
 *    back to `Origin`, which must match the forwarded host.
 */

export const PROXY_SECRET_HEADER = "x-proxy-secret"

/**
 * How the panel decides whether a request came through the proxy:
 * - `secret`: `PROXY_SECRET` is set; the request must carry it;
 * - `development`: not production and no secret; everything is trusted;
 * - `demo`: production, no secret, `KIT_DEMO_MODE=1`; everything is trusted;
 * - `unconfigured`: production, no secret, no demo mode; nothing is trusted.
 */
export type TrustMode = "secret" | "development" | "demo" | "unconfigured"

export function trustMode(): TrustMode {
  if (process.env.PROXY_SECRET) return "secret"
  if (process.env.NODE_ENV !== "production") return "development"
  if (process.env.KIT_DEMO_MODE === "1") return "demo"
  return "unconfigured"
}

const warned = new Set<TrustMode>()

function warnOnce(mode: TrustMode) {
  if (warned.has(mode)) return
  warned.add(mode)
  if (mode === "unconfigured")
    console.error(
      "PROXY_SECRET is not set: the panel refuses every request (503). Set it in the env_file, and send it from the access proxy as X-Proxy-Secret."
    )
  else if (mode === "demo")
    console.warn(
      "KIT_DEMO_MODE=1 and no PROXY_SECRET: the panel trusts any client that reaches its port. For a demo only, never a deployment."
    )
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}

/**
 * True when the request carries the proxy's secret, or the mode trusts every
 * request (development, demo). False when production has no secret.
 */
export function fromProxy(headers: Headers): boolean {
  const mode = trustMode()
  if (mode !== "secret") {
    warnOnce(mode)
    return mode !== "unconfigured"
  }
  const sent = headers.get(PROXY_SECRET_HEADER)
  if (!sent) return false
  // Hash both sides so the comparison is constant-time whatever the lengths.
  return timingSafeEqual(
    digest(sent),
    digest(process.env.PROXY_SECRET as string)
  )
}

/** Why a request is refused (status and the client-facing detail), or null. */
export type Refusal = { status: 403 | 503; detail: string }

/**
 * Null when the request came through the access proxy; otherwise the answer
 * to give: 503 when production has no `PROXY_SECRET` (the panel is not
 * configured; the log says why), 403 when the request lacks the secret.
 */
export function proxyRefusal(headers: Headers): Refusal | null {
  if (fromProxy(headers)) return null
  return trustMode() === "unconfigured"
    ? { status: 503, detail: "the panel is not configured (PROXY_SECRET)" }
    : { status: 403, detail: "not via the access proxy" }
}

/** Paths the provenance check never covers: the container's health check. */
export const UNCHECKED_PATHS: readonly string[] = ["/healthz"]

/**
 * For proxy.ts: a plain-text refusal for a page request that did not come
 * through the access proxy (Server Components would otherwise render the
 * panel's data with its backend credential), or null to go on. `/healthz`
 * is let through.
 */
export function refuseUnproxied(request: {
  headers: Headers
  nextUrl: { pathname: string }
}): Response | null {
  if (UNCHECKED_PATHS.includes(request.nextUrl.pathname)) return null
  const refusal = proxyRefusal(request.headers)
  if (!refusal) return null
  return new Response(`${refusal.detail}\n`, {
    status: refusal.status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  })
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

/** True when a state-changing request came from the panel's own origin. */
export function sameOriginWrite(method: string, headers: Headers): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true
  const site = headers.get("sec-fetch-site")
  if (site) return site === "same-origin"
  const origin = headers.get("origin")
  // No Sec-Fetch-Site and no Origin: not a browser's cross-site request
  // (browsers send Origin on every cross-site POST). Scripts may proceed.
  if (!origin) return true
  const host = headers.get("x-forwarded-host") ?? headers.get("host")
  if (!host) return false
  try {
    return new URL(origin).host === host.split(",")[0].trim()
  } catch {
    return false
  }
}

/**
 * The operator's name from the identity header, or null. Refuses a value with
 * a comma: Node joins repeated headers with ", ", so a comma means the client
 * sent its own copy and the proxy appended instead of replacing.
 */
export function operatorFrom(headers: Headers, name: string): string | null {
  if (!fromProxy(headers)) return null
  const value = headers.get(name)?.trim()
  if (!value || value.includes(",")) return null
  return value
}
