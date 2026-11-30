// No `server-only` import: node:crypto already keeps it out of client bundles,
// and the checks stay unit-testable.
import { createHash, timingSafeEqual } from "node:crypto"

/**
 * What the panel checks before it trusts a request (DESIGN.md §15).
 *
 * 1. **It came through the access proxy.** Caddy terminates mTLS and sends
 *    `X-Proxy-Secret: <PROXY_SECRET>` with every request. The panel compares
 *    it in constant time. Without it, anything that can reach the panel's port
 *    (a local process, another container on the compose network) could send
 *    its own identity header. Set `PROXY_SECRET` (an env_file secret) in every
 *    deployment; when it is unset (local dev) the check is skipped, and a
 *    production server logs a warning once.
 * 2. **A state-changing request came from the panel's own pages** (CSRF). The
 *    client certificate is sent on cross-site requests just like a cookie, so
 *    a page on another site could otherwise POST to `/api` as the operator.
 *    Browsers mark every request with `Sec-Fetch-Site`; anything but
 *    `same-origin` is refused for non-GET/HEAD. Old browsers without it fall
 *    back to `Origin`, which must match the forwarded host.
 */

export const PROXY_SECRET_HEADER = "x-proxy-secret"

let warned = false

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}

/** True when the request carries the proxy's secret (or none is configured). */
export function fromProxy(headers: Headers): boolean {
  const secret = process.env.PROXY_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === "production" && !warned) {
      warned = true
      console.warn(
        "PROXY_SECRET is not set: the panel trusts any client that reaches its port."
      )
    }
    return true
  }
  const sent = headers.get(PROXY_SECRET_HEADER)
  if (!sent) return false
  // Hash both sides so the comparison is constant-time whatever the lengths.
  return timingSafeEqual(digest(sent), digest(secret))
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
