import { afterEach, describe, expect, it, vi } from "vitest"

import { fromProxy, operatorFrom, sameOriginWrite } from "@/lib/proxy-trust"

const h = (init: Record<string, string>) => new Headers(init)

describe("sameOriginWrite (CSRF)", () => {
  it("lets reads through from anywhere", () => {
    expect(sameOriginWrite("GET", h({ "sec-fetch-site": "cross-site" }))).toBe(
      true
    )
  })
  it("refuses a cross-site or same-site write, allows same-origin", () => {
    expect(sameOriginWrite("POST", h({ "sec-fetch-site": "cross-site" }))).toBe(
      false
    )
    expect(sameOriginWrite("POST", h({ "sec-fetch-site": "same-site" }))).toBe(
      false
    )
    expect(
      sameOriginWrite("DELETE", h({ "sec-fetch-site": "same-origin" }))
    ).toBe(true)
  })
  it("falls back to Origin against the forwarded host", () => {
    const host = { "x-forwarded-host": "panel.example.dev" }
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "https://panel.example.dev" })
      )
    ).toBe(true)
    expect(
      sameOriginWrite("POST", h({ ...host, origin: "https://evil.example" }))
    ).toBe(false)
    expect(sameOriginWrite("POST", h({ ...host, origin: "null" }))).toBe(false)
  })
  it("lets a non-browser client (no Origin, no Sec-Fetch-Site) through", () => {
    expect(sameOriginWrite("POST", h({}))).toBe(true)
  })
})

describe("fromProxy and operatorFrom", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("trusts everything when no secret is configured (local dev)", () => {
    vi.stubEnv("PROXY_SECRET", "")
    expect(fromProxy(h({}))).toBe(true)
  })
  it("needs the exact secret when one is configured", () => {
    vi.stubEnv("PROXY_SECRET", "s3cret-value")
    expect(fromProxy(h({}))).toBe(false)
    expect(fromProxy(h({ "x-proxy-secret": "wrong" }))).toBe(false)
    expect(fromProxy(h({ "x-proxy-secret": "s3cret-value" }))).toBe(true)
  })
  it("ignores the identity header without the secret, and refuses a joined value", () => {
    vi.stubEnv("PROXY_SECRET", "s3cret-value")
    const id = { "x-client-identity": "alice" }
    expect(operatorFrom(h(id), "x-client-identity")).toBeNull()
    const ok = { ...id, "x-proxy-secret": "s3cret-value" }
    expect(operatorFrom(h(ok), "x-client-identity")).toBe("alice")
    expect(
      operatorFrom(
        h({ ...ok, "x-client-identity": "evil, alice" }),
        "x-client-identity"
      )
    ).toBeNull()
  })
})
