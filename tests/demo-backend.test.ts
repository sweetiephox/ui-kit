import { describe, expect, it } from "vitest"

import { fieldErrors, ApiError } from "@/lib/api"
import {
  jobAt,
  nodesPage,
  startJob,
  validateNode,
  validateSettings,
  DEFAULT_SETTINGS,
  type LiveJob,
} from "@/lib/demo-backend"
import { NODES } from "@/lib/demo-data"

describe("mock backend: nodes", () => {
  it("has 100+ nodes, deterministically", () => {
    expect(NODES.length).toBeGreaterThanOrEqual(100)
    expect(NODES[0].name).toBe("ams-edge-01")
  })

  it("pages with cursors until the end", () => {
    const seen: string[] = []
    let cursor: string | undefined
    for (;;) {
      const page = nodesPage({ cursor, limit: "40" })
      seen.push(...page.items.map((n) => n.name))
      if (!page.next_cursor) break
      cursor = page.next_cursor
    }
    expect(seen).toHaveLength(NODES.length)
    expect(new Set(seen).size).toBe(NODES.length)
  })

  it("sorts both ways, missing values last", () => {
    const asc = nodesPage({ sort: "sessions", limit: "100" }).items
    const desc = nodesPage({ sort: "-sessions", limit: "100" }).items
    expect(asc[0].sessions).toBeLessThanOrEqual(asc[1].sessions ?? Infinity)
    expect(desc[0].sessions).toBeGreaterThanOrEqual(desc[1].sessions ?? 0)
    const tail = (sort: string) =>
      nodesPage({ sort, cursor: "o100", limit: "100" }).items.at(-1)?.sessions
    expect(tail("sessions")).toBeNull()
    expect(tail("-sessions")).toBeNull()
  })

  it("filters, and counts each facet without its own filter", () => {
    const page = nodesPage({ state: "down", region: "eu-west" })
    expect(
      page.items.every((n) => n.state === "down" && n.region === "eu-west")
    ).toBe(true)
    // The state chips still count every state in eu-west.
    expect(Object.keys(page.facets.state).length).toBeGreaterThan(1)
    expect(nodesPage({ q: "ams-edge-0?" }).total).toBe(8)
  })
})

describe("mock backend: validation", () => {
  const good = {
    name: "ams-edge-42",
    region: "eu-west" as const,
    role: "edge" as const,
    address: "10.99.0.1",
    capacity: 1000,
    team: "core" as const,
    tags: [],
    note: "",
  }

  it("accepts a good node and refuses a taken name or address", () => {
    expect(validateNode(good)).toEqual([])
    const taken = validateNode({
      ...good,
      name: "ams-edge-01",
      address: NODES[1].address,
    })
    const error = new ApiError(422, "", taken)
    expect(fieldErrors(error)).toEqual({
      name: "A node named ams-edge-01 already exists.",
      address: `Already assigned to ${NODES[1].name}.`,
    })
  })

  it("lets an edit keep its own address", () => {
    const node = NODES[3]
    expect(validateNode({ ...good, address: node.address }, node.name)).toEqual(
      []
    )
  })

  it("refuses an http webhook in settings", () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual([])
    expect(
      validateSettings({ ...DEFAULT_SETTINGS, alertWebhook: "http://x" })[0].loc
    ).toEqual(["body", "alertWebhook"])
  })
})

describe("mock backend: jobs", () => {
  it("queues, runs and finishes on the clock", () => {
    const job = startJob("rotate-certs", "eu-west", 0) as LiveJob
    expect(job.state).toBe("queued")
    expect(jobAt(job.id, 5_000)?.state).toBe("running")
    const done = jobAt(job.id, 60_000)!
    expect(done.state).toBe("done")
    expect(done.progress.done).toBe(done.progress.total)
  })

  it("fails a rollout to ap-south part way", () => {
    const job = startJob("rollout", "ap-south", 0) as LiveJob
    const failed = jobAt(job.id, 60_000)!
    expect(failed.state).toBe("failed")
    expect(failed.progress.error).toMatch(/disk full/)
    expect(failed.progress.done).toBeLessThan(failed.progress.total)
  })

  it("answers 422 for an unknown kind and 404 for a foreign id", () => {
    expect(Array.isArray(startJob("reboot", "eu-west", 0))).toBe(true)
    expect(jobAt("j-4100", 0)).toBeNull()
  })
})
