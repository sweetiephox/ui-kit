import { describe, expect, it } from "vitest"

import { ApiError, backendUrl } from "@/lib/api"

describe("backendUrl", () => {
  const base = "http://api:8000/v1"
  it("keeps paths under BACKEND_URL", () => {
    expect(backendUrl(base, "/nodes?x=1").href).toBe(
      "http://api:8000/v1/nodes?x=1"
    )
    expect(backendUrl(`${base}/`, "/nodes").href).toBe(
      "http://api:8000/v1/nodes"
    )
  })
  it("refuses anything that would send the token elsewhere", () => {
    for (const bad of [
      "@evil.example/x",
      "//evil.example/x",
      "/../x",
      "/a/../../x",
      "\\evil",
      "nodes",
    ]) {
      expect(() => backendUrl(base, bad), bad).toThrow(ApiError)
    }
    // "@" inside the path stays a path segment on the backend's host.
    expect(backendUrl(base, "/@evil.example/x").host).toBe("api:8000")
  })
})

describe("demo glob matcher", async () => {
  const { globMatch } = await import("@/lib/demo-backend")
  it("matches * and ? like before", () => {
    expect(globMatch("ams-*", "ams-edge-01")).toBe(true)
    expect(globMatch("*-0?", "ams-edge-01")).toBe(true)
    expect(globMatch("fra-*", "ams-edge-01")).toBe(false)
    expect(globMatch("*", "")).toBe(true)
  })
  it("doesn't blow up on a pathological pattern", () => {
    const started = performance.now()
    globMatch("*a*a*a*a*a*a*a*a*a*a*a*a*a*a*a*!", "a".repeat(28))
    expect(performance.now() - started).toBeLessThan(50)
  })
})

describe("lock hashes ignore CRLF", async () => {
  const { sha256 } = await import("../bin/kit-lib.mjs")
  it("hashes a CRLF text file like its LF version, binaries untouched", () => {
    expect(sha256(Buffer.from("a\r\nb\r\n"))).toBe(
      sha256(Buffer.from("a\nb\n"))
    )
    const bin = Buffer.from([0, 13, 10])
    expect(sha256(bin)).not.toBe(sha256(Buffer.from([0, 10])))
  })
})
