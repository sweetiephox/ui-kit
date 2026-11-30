import type { NextRequest } from "next/server"

import { withCsp } from "@/lib/csp"
import { refuseUnproxied } from "@/lib/proxy-trust"

// The panel's proxy (Next 16's middleware). The kit's parts: every page
// request must come through the access proxy (lib/proxy-trust.ts: it carries
// X-Proxy-Secret; a production panel without PROXY_SECRET refuses all of
// them), so no Server Component renders panel data for a client that reached
// the port directly; and the CSP nonce (lib/csp.ts). Add the panel's own
// logic after the check, keeping withCsp's response.
export function proxy(request: NextRequest) {
  return refuseUnproxied(request) ?? withCsp(request)
}

export const config = {
  // Every rendered page (and the Server Functions posted to them); not static
  // files or the /api proxy, which checks the proxy itself and whose JSON
  // needs no policy. Matching /api makes Next buffer every body (next.config.ts
  // keeps that buffer above the route's limit, so a long body is still 413).
  // /healthz is matched but never refused (the container's health check).
  matcher: "/((?!_next/static|_next/image|icon|apple-icon|api/).*)",
}
