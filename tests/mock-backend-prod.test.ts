// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/mock-backend/[...path]/route"

afterEach(() => vi.unstubAllEnvs())
const ctx = { params: Promise.resolve({ path: ["nodes"] }) }

describe("mock backend in production", () => {
  it("answers 404 in a production build unless the showcase asks for it", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("SHOWCASE_MOCK", "")
    expect(
      (await GET(new Request("http://x/mock-backend/nodes"), ctx)).status
    ).toBe(404)
    vi.stubEnv("SHOWCASE_MOCK", "1")
    expect(
      (await GET(new Request("http://x/mock-backend/nodes"), ctx)).status
    ).toBe(200)
  })
})
