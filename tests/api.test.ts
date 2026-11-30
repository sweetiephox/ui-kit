import { afterEach, describe, expect, it, vi } from "vitest"

import { ApiError, fieldErrors, formatDetail, request } from "@/lib/api"

afterEach(() => vi.unstubAllGlobals())

function respond(body: BodyInit | null, init: ResponseInit) {
  const fetch = vi.fn(async () => new Response(body, init))
  vi.stubGlobal("fetch", fetch)
  return fetch
}

describe("formatDetail", () => {
  it("passes a plain detail through", () => {
    expect(formatDetail("pool not found", "x")).toBe("pool not found")
  })

  it("flattens a FastAPI 422 validation array", () => {
    const detail = [
      { loc: ["body", "interval"], msg: "must be at least 60" },
      { loc: ["body", "name"], msg: "field required" },
    ]
    expect(formatDetail(detail, "x")).toBe(
      "interval: must be at least 60; name: field required"
    )
  })

  it("never returns an empty message", () => {
    expect(formatDetail("", "502")).toBe("502")
    expect(formatDetail("   ", "502")).toBe("502")
    expect(formatDetail({ weird: true }, "fallback")).toBe("fallback")
  })
})

describe("request", () => {
  it("says the status when an error has no body (HTTP/2 has no status text)", async () => {
    respond(null, { status: 502, statusText: "" })
    await expect(request("/nodes")).rejects.toMatchObject({
      status: 502,
      message: "502",
    })
  })

  it("keeps the raw detail and maps 422s to fields", async () => {
    respond(
      JSON.stringify({ detail: [{ loc: ["body", "name"], msg: "taken" }] }),
      { status: 422 }
    )
    const error = await request("/nodes", {
      method: "POST",
      body: "{}",
    }).catch((caught) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(fieldErrors(error)).toEqual({ name: "taken" })
  })

  it("turns a non-JSON success into an ApiError", async () => {
    respond("<html>proxy page</html>", { status: 200 })
    await expect(request("/nodes")).rejects.toBeInstanceOf(ApiError)
  })

  it("returns undefined for 204 and empty bodies", async () => {
    respond(null, { status: 204 })
    await expect(request("/nodes/x/run")).resolves.toBeUndefined()
  })

  it("sets JSON only for string bodies", async () => {
    const fetch = respond("{}", { status: 200 })
    await request("/a", { method: "POST", body: "{}" })
    await request("/b", { method: "POST", body: new FormData() })
    const calls = fetch.mock.calls as unknown as [string, RequestInit][]
    expect(new Headers(calls[0][1].headers).get("content-type")).toBe(
      "application/json"
    )
    expect(new Headers(calls[1][1].headers).get("content-type")).toBeNull()
  })

  it("reports a caller abort as cancelled, not as unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("aborted", "AbortError")
      })
    )
    const controller = new AbortController()
    controller.abort()
    await expect(
      request("/nodes", { signal: controller.signal })
    ).rejects.toMatchObject({ status: 499 })
  })
})
