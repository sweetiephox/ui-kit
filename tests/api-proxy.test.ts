// @vitest-environment node
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GET, POST } from "@/app/api/[...path]/route"

const params = (path: string[]) => ({ params: Promise.resolve({ path }) })

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "http://api:8000/v1")
  vi.stubEnv("PROXY_SECRET", "")
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function backendReturns(response: Response) {
  const fetch = vi.fn(async () => response)
  vi.stubGlobal("fetch", fetch)
  return fetch
}

describe("/api proxy response headers", () => {
  it("keeps every Set-Cookie and drops the backend's security headers", async () => {
    const h = new Headers()
    h.append("set-cookie", "a=1")
    h.append("set-cookie", "b=2")
    h.set("content-security-policy", "default-src *")
    h.set("x-frame-options", "ALLOWALL")
    h.set("x-custom", "kept")
    backendReturns(new Response("{}", { headers: h }))
    const res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.headers.getSetCookie()).toEqual(["a=1", "b=2"])
    expect(res.headers.get("content-security-policy")).toBeNull()
    expect(res.headers.get("x-frame-options")).toBeNull()
    expect(res.headers.get("x-custom")).toBe("kept")
  })

  it("drops Next's internal control headers from the backend's answer", async () => {
    const h = new Headers()
    h.set("x-middleware-rewrite", "http://panel/admin")
    h.set("x-middleware-next", "1")
    h.set("x-nextjs-cache", "HIT")
    h.set("x-custom", "kept")
    backendReturns(new Response("{}", { headers: h }))
    const res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.headers.get("x-middleware-rewrite")).toBeNull()
    expect(res.headers.get("x-middleware-next")).toBeNull()
    expect(res.headers.get("x-nextjs-cache")).toBeNull()
    expect(res.headers.get("x-custom")).toBe("kept")
  })

  it("drops a redirect to another origin, rewrites one under BACKEND_URL", async () => {
    backendReturns(
      new Response(null, {
        status: 302,
        headers: { location: "http://internal-db:5432/x" },
      })
    )
    let res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.headers.get("location")).toBeNull()
    backendReturns(
      new Response(null, {
        status: 302,
        headers: { location: "http://api:8000/v1/nodes/7" },
      })
    )
    res = await GET(new NextRequest("http://panel/api/x"), params(["x"]))
    expect(res.headers.get("location")).toBe("/api/nodes/7")
  })
})

describe("/api proxy limits", () => {
  it("answers 504 when the backend doesn't start answering in time", async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: unknown, init: RequestInit) =>
          new Promise((_, reject) =>
            init.signal?.addEventListener("abort", () =>
              reject(new Error("aborted"))
            )
          )
      )
    )
    const pending = GET(
      new NextRequest("http://panel/api/slow"),
      params(["slow"])
    )
    await vi.advanceTimersByTimeAsync(31_000)
    expect((await pending).status).toBe(504)
  })

  it("refuses a body over the cap before forwarding it", async () => {
    const fetch = backendReturns(new Response("{}"))
    const req = new NextRequest("http://panel/api/upload", {
      method: "POST",
      headers: {
        "content-length": String(11 * 1024 * 1024),
        "sec-fetch-site": "same-origin",
      },
      body: "x",
    })
    expect((await POST(req, params(["upload"]))).status).toBe(413)
    expect(fetch).not.toHaveBeenCalled()
  })
})
