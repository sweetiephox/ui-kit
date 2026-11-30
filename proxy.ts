import type { NextRequest } from "next/server"

import { withCsp } from "@/lib/csp"
import { refuseUnproxied } from "@/lib/proxy-trust"

// The panel's proxy (Next 16's middleware). The kit's parts: pages only for
// requests that came through the access proxy (lib/proxy-trust.ts; the
// showcase runs in demo mode, KIT_DEMO_MODE, set in next.config.ts, so it
// needs no proxy), and the CSP nonce (lib/csp.ts). Add the panel's own logic
// after the check, keeping withCsp's response.
export function proxy(request: NextRequest) {
  // The showcase's stand-in backend is called by the panel's own server
  // (BACKEND_URL), never through the access proxy: it is the backend, not a
  // panel page.
  if (request.nextUrl.pathname.startsWith("/mock-backend/"))
    return withCsp(request)
  return refuseUnproxied(request) ?? withCsp(request)
}

export const config = {
  // Every rendered page; not static files or the /api proxy's JSON, which
  // checks the proxy itself and needs no policy (add /api back here if the
  // panel's own logic needs it). /healthz is matched but never refused.
  matcher: "/((?!_next/static|_next/image|icon|apple-icon|api/).*)",
}
