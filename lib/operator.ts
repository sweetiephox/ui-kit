import "server-only"

import { headers } from "next/headers"

import { kitConfig } from "@/kit.config"
import { operatorFrom } from "@/lib/proxy-trust"

/**
 * Optional: who is using the panel, for showing their name or recording who
 * paused what. Only for panels that need it.
 *
 * The panel does no auth itself. The access proxy in front of it terminates
 * mTLS, checks the client certificate, and puts the verified identity in
 * `kitConfig.operatorHeader` (default `X-mTLS-Username`), replacing any copy
 * the client sent.
 *
 * The header counts only when the request also carries the proxy's
 * `PROXY_SECRET` (lib/proxy-trust.ts), so a process that reaches the panel's
 * port directly can't name itself. A value with a comma (a client copy the
 * proxy appended to) is refused. Reading it makes the route dynamic.
 */
export const OPERATOR_HEADER = kitConfig.operatorHeader.toLowerCase()

export async function getOperator(): Promise<string | null> {
  return operatorFrom(await headers(), OPERATOR_HEADER)
}
