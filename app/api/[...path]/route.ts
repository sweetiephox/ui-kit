import type { NextRequest } from "next/server"

import { kitConfig } from "@/kit.config"
import { capped } from "@/lib/body-limit"

import {
  PROXY_SECRET_HEADER,
  proxyRefusal,
  sameOriginWrite,
} from "@/lib/proxy-trust"

/**
 * The panel's door to its backend. The browser only ever calls same-origin
 * `/api/*`; this forwards it to `BACKEND_URL`, read at runtime from compose's
 * `environment:` (not baked in at build), so one image works anywhere.
 *
 * The access proxy's site has one upstream (the panel), so the backend never
 * needs a public route, CORS or a second hostname. Set `BACKEND_TOKEN` (an
 * env_file secret) when the backend wants a bearer token; the browser never
 * sees it. The proxy's identity header (`kitConfig.operatorHeader`) is passed
 * on like any other header: the proxy has already replaced any copy the
 * client sent.
 *
 * Redirects are never followed (`redirect: "manual"`), and a backend redirect
 * must not leak `BACKEND_URL` to the browser: a trailing slash is dropped
 * before forwarding (FastAPI would 307 it), and any 3xx `Location` that points
 * at the backend is rewritten to the public `/api/...` path.
 *
 * A `.` or `..` segment (after decoding, so `%2e%2e` too) is refused with 400:
 * `new URL()` would resolve it and the request would leave the path it was
 * sent to. Note that Next's server already resolves plain and single-encoded
 * dot segments before routing (`/api/table/%2e%2e/admin/flows` reaches this
 * handler as `/api/admin/flows`), so what this catches is what survives that,
 * such as `%252e%252e`. Refusing the single-encoded form needs the edge (Caddy).
 */

export const dynamic = "force-dynamic"

// The panel's own security headers (next.config.ts) win: a backend copy of
// these would weaken or contradict them.
const PANEL_OWNED = new Set([
  "content-security-policy",
  "content-security-policy-report-only",
  "x-frame-options",
  "strict-transport-security",
  "referrer-policy",
  "x-content-type-options",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "cross-origin-embedder-policy",
  "permissions-policy",
])

// How long the backend may take to start answering: `kitConfig.apiTimeoutMs`,
// else 30 s. Streams (SSE) are not cut: the timer stops once the response headers
// arrive.
const HEADERS_TIMEOUT_MS = kitConfig.apiTimeoutMs ?? 30_000
// Request bodies larger than this are refused before they are forwarded.
const MAX_BODY_BYTES = 10 * 1024 * 1024

// Hop-by-hop and per-connection headers never cross a proxy.
const DROP = new Set([
  "connection",
  "keep-alive",
  "host",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "proxy-authorization",
  "proxy-connection",
  "content-length",
  "accept-encoding",
])

async function forward(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  // Only requests that came through the access proxy (lib/proxy-trust.ts:
  // 403 without its secret, 503 when production has no PROXY_SECRET at
  // all), and writes only from the panel's own pages (CSRF: the client
  // certificate travels with cross-site requests like a cookie).
  const refusal = proxyRefusal(request.headers)
  if (refusal) {
    return Response.json({ detail: refusal.detail }, { status: refusal.status })
  }
  const backend = process.env.BACKEND_URL
  if (!backend) {
    return Response.json(
      { detail: "BACKEND_URL is not set for this panel." },
      { status: 503 }
    )
  }
  if (!sameOriginWrite(request.method, request.headers)) {
    return Response.json(
      { detail: "cross-site request refused" },
      { status: 403 }
    )
  }

  const { path } = await params
  if (path.some(isDotSegment)) {
    return Response.json({ detail: "invalid path" }, { status: 400 })
  }
  // `/api/x/` arrives as ["x", ""]: forward it as /x, not /x/.
  const parts = [...path]
  while (parts.length && parts[parts.length - 1] === "") parts.pop()
  const base = backend.replace(/\/$/, "")
  const target = new URL(`${base}/${parts.map(encodeURIComponent).join("/")}`)
  target.search = request.nextUrl.search

  const headers = new Headers()
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase()
    // The proxy's secret is between the proxy and the panel only.
    if (!DROP.has(lower) && lower !== PROXY_SECRET_HEADER)
      headers.set(key, value)
  })
  if (process.env.BACKEND_TOKEN) {
    headers.set("authorization", `Bearer ${process.env.BACKEND_TOKEN}`)
  }

  const hasBody = !["GET", "HEAD"].includes(request.method)
  const length = Number(request.headers.get("content-length") ?? 0)
  if (hasBody && length > MAX_BODY_BYTES) {
    return Response.json({ detail: "request body too large" }, { status: 413 })
  }
  // A body without Content-Length (chunked), or one longer than it said, is counted
  // as it streams and cut past the limit (the backend sees an aborted request).
  const counted =
    hasBody && request.body ? capped(request.body, MAX_BODY_BYTES) : null
  const waiting = new AbortController()
  const timer = setTimeout(() => waiting.abort(), HEADERS_TIMEOUT_MS)
  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: counted ? counted.body : undefined,
      // Required by Node's fetch to stream a request body.
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, waiting.signal]),
    } as RequestInit)
  } catch {
    if (counted?.tooLarge()) {
      return Response.json(
        { detail: "request body too large" },
        { status: 413 }
      )
    }
    if (waiting.signal.aborted) {
      return Response.json(
        { detail: "The backend did not answer in time." },
        { status: 504 }
      )
    }
    return Response.json(
      { detail: "The backend is unreachable." },
      { status: 502 }
    )
  } finally {
    clearTimeout(timer)
  }

  const out = new Headers()
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase()
    if (
      DROP.has(lower) ||
      PANEL_OWNED.has(lower) ||
      lower === "content-encoding" ||
      // Next's internal control headers: a backend must never steer the
      // framework (rewrites, redirects, cache) through its answer.
      lower.startsWith("x-middleware-") ||
      lower.startsWith("x-nextjs-")
    )
      return
    // forEach yields each Set-Cookie on its own: append, or only the last survives.
    if (lower === "set-cookie") out.append(key, value)
    else out.set(key, value)
  })
  const location = out.get("location")
  if (location) {
    const publicPath = toPublic(location, target, base)
    if (publicPath === undefined) out.delete("location")
    else out.set("location", publicPath)
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  })
}

/** `.` or `..`, percent-encoded or not, however many times. */
function isDotSegment(part: string): boolean {
  let current = part
  for (let round = 0; round < 4; round++) {
    if (current === "." || current === "..") return true
    let decoded: string
    try {
      decoded = decodeURIComponent(current)
    } catch {
      return false
    }
    if (decoded === current) return false
    current = decoded
  }
  return true
}

/**
 * A Location under BACKEND_URL as the browser's /api path. undefined (the
 * header is dropped): another origin, which could name an internal host, or
 * the backend's origin outside BACKEND_URL, or unparseable.
 */
function toPublic(
  location: string,
  target: URL,
  base: string
): string | undefined {
  let resolved: URL
  try {
    resolved = new URL(location, target)
  } catch {
    return undefined
  }
  const root = new URL(`${base}/`)
  if (resolved.origin !== root.origin) return undefined
  if (!`${resolved.pathname}/`.startsWith(root.pathname)) return undefined
  const rest = resolved.pathname
    .slice(root.pathname.length)
    .replace(/^\/?/, "/")
  return `/api${rest === "/" ? "" : rest}${resolved.search}${resolved.hash}`
}

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
}
