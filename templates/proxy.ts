import type { NextRequest } from "next/server"

import { withCsp } from "@/lib/csp"

// The panel's proxy (Next 16's middleware). The kit's part is the CSP nonce
// (lib/csp.ts); add the panel's own logic here, keeping withCsp's response.
export function proxy(request: NextRequest) {
  return withCsp(request)
}

export const config = {
  // Every rendered page; not static files or the /api proxy, whose JSON needs
  // no policy. Matching /api makes Next buffer every body (next.config.ts
  // keeps that buffer above the route's limit, so a long body is still 413).
  matcher: "/((?!_next/static|_next/image|icon|apple-icon|api/).*)",
}
