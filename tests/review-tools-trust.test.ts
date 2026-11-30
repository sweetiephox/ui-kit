// @vitest-environment node
/**
 * Proxy provenance (lib/proxy-trust.ts): production fails closed without
 * PROXY_SECRET, pages (proxy.ts), /api and server-side backend reads all
 * check it, the showcase's demo mode trusts everyone, /healthz stays open.
 */
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const incoming = vi.hoisted(() => ({
  headers: null as Headers | null,
}))
vi.mock("next/headers", () => ({
  headers: async () => {
    if (!incoming.headers)
      throw new Error("`headers` was called outside a request scope.")
    return incoming.headers
  },
}))

import { GET } from "@/app/api/[...path]/route"
import { GET as health } from "@/app/healthz/route"
import { backend } from "@/lib/server-api"
import {
  fromProxy,
  operatorFrom,
  proxyRefusal,
  refuseUnproxied,
  trustMode,
} from "@/lib/proxy-trust"
import { proxy as showcaseProxy } from "@/proxy"
import { proxy as panelProxy } from "@/templates/proxy"

const SECRET = "s3cret-value"
const params = (path: string[]) => ({ params: Promise.resolve({ path }) })
const page = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://panel${path}`, { headers })

let errors: ReturnType<typeof vi.spyOn>
let warns: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  errors = vi.spyOn(console, "error").mockImplementation(() => {})
  warns = vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.stubEnv("PROXY_SECRET", "")
  vi.stubEnv("KIT_DEMO_MODE", "")
  vi.stubEnv("BACKEND_URL", "http://api:8000")
  incoming.headers = null
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("trust modes", () => {
  it("picks secret, development, demo or unconfigured", () => {
    vi.stubEnv("NODE_ENV", "development")
    expect(trustMode()).toBe("development")
    vi.stubEnv("NODE_ENV", "production")
    expect(trustMode()).toBe("unconfigured")
    vi.stubEnv("KIT_DEMO_MODE", "1")
    expect(trustMode()).toBe("demo")
    vi.stubEnv("PROXY_SECRET", SECRET)
    expect(trustMode()).toBe("secret") // a secret always wins over demo mode
  })

  it("fails closed in production without a secret, and logs why", () => {
    vi.stubEnv("NODE_ENV", "production")
    expect(fromProxy(new Headers())).toBe(false)
    expect(
      operatorFrom(
        new Headers({ "x-mtls-username": "alice" }),
        "x-mtls-username"
      )
    ).toBeNull()
    expect(proxyRefusal(new Headers())).toEqual({
      status: 503,
      detail: "the panel is not configured (PROXY_SECRET)",
    })
    expect(errors).toHaveBeenCalled()
  })

  it("demo mode trusts any client, with a warning", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("KIT_DEMO_MODE", "1")
    expect(proxyRefusal(new Headers())).toBeNull()
    expect(
      operatorFrom(
        new Headers({ "x-mtls-username": "alice" }),
        "x-mtls-username"
      )
    ).toBe("alice")
    expect(warns).toHaveBeenCalled()
  })

  it("with a secret, refuses a request without it (403), takes one with it", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", SECRET)
    expect(proxyRefusal(new Headers())?.status).toBe(403)
    expect(
      proxyRefusal(new Headers({ "x-proxy-secret": "wrong" }))?.status
    ).toBe(403)
    expect(proxyRefusal(new Headers({ "x-proxy-secret": SECRET }))).toBeNull()
  })
})

describe("pages: proxy.ts", () => {
  for (const [name, proxy] of [
    ["the panel template", panelProxy],
    ["the showcase", showcaseProxy],
  ] as const) {
    it(`${name} refuses an unproxied page before rendering`, async () => {
      vi.stubEnv("NODE_ENV", "production")
      vi.stubEnv("PROXY_SECRET", SECRET)
      const refused = proxy(page("/items"))
      expect(refused.status).toBe(403)
      expect(refused.headers.get("cache-control")).toBe("no-store")
      expect(await refused.text()).toBe("not via the access proxy\n")
      // Through the proxy: Next goes on to render, with the CSP nonce.
      const ok = proxy(page("/items", { "x-proxy-secret": SECRET }))
      expect(ok.status).toBe(200)
      expect(ok.headers.get("content-security-policy")).toContain("nonce-")
    })

    it(`${name} answers 503 when production has no secret, but not /healthz`, () => {
      vi.stubEnv("NODE_ENV", "production")
      expect(proxy(page("/")).status).toBe(503)
      expect(proxy(page("/healthz")).status).toBe(200)
    })
  }

  it("the showcase's stand-in backend is not a page: its server reaches it directly", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", SECRET)
    expect(showcaseProxy(page("/mock-backend/nodes")).status).toBe(200)
    expect(panelProxy(page("/mock-backend/nodes")).status).toBe(403)
  })

  it("lets every page through in development and demo mode", () => {
    vi.stubEnv("NODE_ENV", "development")
    expect(refuseUnproxied(page("/"))).toBeNull()
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("KIT_DEMO_MODE", "1")
    expect(refuseUnproxied(page("/demo/nodes"))).toBeNull()
  })

  it("the health check answers without the proxy", async () => {
    vi.stubEnv("NODE_ENV", "production")
    expect(health().status).toBe(200)
  })
})

describe("/api", () => {
  it("answers 503 in production without a secret, before reaching the backend", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    const res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.status).toBe(503)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("refuses an unproxied request even when BACKEND_URL is unset (no config leak)", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", SECRET)
    vi.stubEnv("BACKEND_URL", "")
    const res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.status).toBe(403)
  })
})

describe("server-side reads: backend()", () => {
  it("refuses a request that did not come through the proxy before using the token", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", SECRET)
    vi.stubEnv("BACKEND_TOKEN", "backend-token")
    const fetch = vi.fn(async () => Response.json({ ok: true }))
    vi.stubGlobal("fetch", fetch)

    incoming.headers = new Headers()
    await expect(backend("/nodes")).rejects.toMatchObject({ status: 403 })
    expect(fetch).not.toHaveBeenCalled()

    incoming.headers = new Headers({ "x-proxy-secret": SECRET })
    await expect(backend("/nodes")).resolves.toEqual({ ok: true })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it("throws 503 in production without a secret", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubGlobal("fetch", vi.fn())
    incoming.headers = new Headers()
    await expect(backend("/nodes")).rejects.toMatchObject({ status: 503 })
  })

  it("outside a request (a script, a cache) there is no client to check", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", SECRET)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json([1]))
    )
    incoming.headers = null
    await expect(backend("/nodes")).resolves.toEqual([1])
  })
})
