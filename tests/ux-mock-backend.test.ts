// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GET, POST, PUT, DELETE } from "@/app/mock-backend/[...path]/route"
import {
  DRAIN_MS,
  PROVISION_MS,
  bulk as runBulk,
  cancelJob,
  drainTimesOut,
  jobHistory,
  launchJob,
  nodesPage,
  notifications,
  overview,
  resetDemoStore,
  runningJob,
  storeNode,
  storeNodes,
  validateNode,
  type LiveJob,
  type NodeAction,
} from "@/lib/demo-backend"
import { createDemoApi } from "@/lib/demo-api"
import {
  NODE_PARAMS,
  cursorOfPage,
  pageOfCursor,
  parseNodeParams,
  toNodesQuery,
} from "@/lib/demo-filters"
import { NODES, isIPv4, regionOfName } from "@/lib/demo-data"
import type { Fetcher } from "@/lib/api"

const bulk = (action: NodeAction, names: string[]) => runBulk(action, names)!

const T0 = Date.parse("2026-11-21T12:00:00Z")

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(T0)
  resetDemoStore()
})
afterEach(() => vi.useRealTimers())

const byState = (state: string) =>
  NODES.filter((node) => node.state === state).map((node) => node.name)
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

describe("writes stick", () => {
  it("drain moves the state, empties the node over time, and shows everywhere", () => {
    const name = byState("serving")[0]
    expect(bulk("drain", [name])).toEqual({ done: [name], failed: [] })
    expect(storeNode(name)?.state).toBe("draining")
    expect(nodesPage({ state: "draining" }).items.map((n) => n.name)).toContain(
      name
    )
    expect(overview().states.draining).toBe(byState("draining").length + 1)
    vi.setSystemTime(T0 + DRAIN_MS)
    expect(storeNode(name)?.sessions).toBe(0)
    expect(bulk("resume", [name]).done).toEqual([name])
    const back = storeNode(name)!
    expect(back.state).toBe("serving")
    expect(back.sessions).toBe(NODES.find((n) => n.name === name)!.sessions)
    expect(back.events[0].what).toBe("Returned to service")
  })

  it("creates a node that provisions, then serves", () => {
    expect(validateNode(good)).toEqual([])
    const api = routeApi()
    return api.createNode(good).then(async (created) => {
      expect(created.state).toBe("provisioning")
      expect((await api.node(good.name)).name).toBe(good.name)
      expect(validateNode(good)[0].msg).toMatch(/already exists/)
      vi.setSystemTime(T0 + PROVISION_MS)
      expect(storeNode(good.name)?.state).toBe("serving")
    })
  })

  it("edits stick and keep the name", async () => {
    const node = NODES[3]
    const updated = await routeApi().updateNode(node.name, {
      ...good,
      name: "ignored",
      region: node.region,
      capacity: 1500,
      address: node.address,
    })
    expect(updated.name).toBe(node.name)
    expect(storeNode(node.name)?.capacity).toBe(1500)
  })

  it("settings stick", async () => {
    const api = routeApi()
    const settings = await api.settings()
    await api.saveSettings({ ...settings, certWarnDays: 21 })
    expect((await api.settings()).certWarnDays).toBe(21)
  })
})

describe("bulk realism", () => {
  it("fails down nodes and some degraded nodes, deterministically", () => {
    const down = byState("down")[0]
    const degraded = byState("degraded")
    const flaky = degraded.filter(drainTimesOut)
    const fine = degraded.filter((name) => !drainTimesOut(name))
    expect(flaky.length).toBeGreaterThan(0)
    expect(flaky.length).toBeLessThan(degraded.length / 2)
    const result = bulk("drain", [down, ...degraded])
    expect(result.done).toEqual(fine)
    expect(result.failed).toEqual([
      { name: down, error: "Down: nothing to drain." },
      ...flaky.map((name) => ({
        name,
        error: "Drain not confirmed: probe timed out.",
      })),
    ])
  })

  it("skips nodes that still hold sessions on delete", () => {
    const busy = NODES.find((n) => n.state === "serving" && n.sessions! > 1)!
    const empty = byState("down")[0]
    const result = bulk("delete", [busy.name, empty])
    expect(result.done).toEqual([empty])
    expect(result.failed[0]).toEqual({
      name: busy.name,
      error: `Still holds ${busy.sessions!.toLocaleString("en-US")} sessions. Drain it first.`,
    })
    expect(storeNode(empty)).toBeUndefined()
    expect(storeNode(busy.name)).toBeDefined()
  })

  it("reports drain or resume on a node already there as failed", () => {
    const serving = byState("serving")[0]
    const draining = byState("draining")[0]
    expect(bulk("resume", [serving]).failed[0].error).toBe("Already serving.")
    expect(bulk("drain", [draining]).failed[0].error).toBe("Already draining.")
  })

  it("matches the single endpoints' 409 copy", async () => {
    const busy = byState("serving")[0]
    const res = await call(DELETE, ["nodes", busy])
    expect(res.status).toBe(409)
    expect((await res.json()).detail).toMatch(
      new RegExp(`^${busy} still holds .* sessions\\. Drain it first\\.$`)
    )
  })
})

describe("restore", () => {
  it("undoes a delete, single and bulk, back in place", async () => {
    const [a, b] = byState("down")
    bulk("delete", [a, b])
    expect(nodesPage({ limit: "100", cursor: "o100" }).total).toBe(
      NODES.length - 2
    )
    const api = routeApi()
    expect((await api.recentlyDeleted()).items.map((i) => i.name)).toEqual([
      b,
      a,
    ])
    expect((await api.restore(a)).name).toBe(a)
    expect(await api.bulk("restore", [b, "ams-edge-99"])).toEqual({
      done: [b],
      failed: [{ name: "ams-edge-99", error: "Not recently deleted." }],
    })
    expect(nodesPage({ limit: "100" }).total).toBe(NODES.length)
    expect(storeNodes().map((n) => n.name)).toEqual(NODES.map((n) => n.name))
    const again = await call(POST, ["nodes", a, "restore"])
    expect(again.status).toBe(404)
  })
})

describe("queries", () => {
  it("filters several states with correct facets", () => {
    const page = nodesPage({ state: "down,degraded", limit: "100" })
    expect(page.total).toBe(byState("down").length + byState("degraded").length)
    expect(page.facets.state.serving).toBe(byState("serving").length)
  })

  it("ANDs space-separated search terms", () => {
    const names = (q: string) =>
      nodesPage({ q, limit: "100" }).items.map((n) => n.name)
    expect(names("fra edge")).toEqual(names("fra-edge-*"))
    expect(names("fra edge").length).toBe(8)
    expect(names(" FRA  EDGE ")).toEqual(names("fra edge"))
    expect(names("fra edge-0?")).toEqual([])
    expect(names("fra relay")).toEqual(names("fra-relay"))
  })

  it("sorts by severity, then name", () => {
    const items = nodesPage({ sort: "severity", limit: "100" }).items
    const down = byState("down").toSorted()
    expect(items.slice(0, down.length).map((n) => n.name)).toEqual(down)
    expect(items[down.length].state).toBe("degraded")
    const desc = nodesPage({ sort: "-severity", limit: "1" }).items[0]
    expect(desc.state).toBe("serving")
  })

  it("the attention total equals the attention filter's count", () => {
    const data = overview()
    expect(data.attention).toHaveLength(8)
    expect(data.attentionTotal).toBe(nodesPage({ attention: "1" }).total)
    expect(data.attentionTotal).toBeGreaterThan(8)
    expect(data.attention[0].state).toBe("down")
    bulk("delete", byState("down"))
    expect(overview().attentionTotal).toBe(nodesPage({ attention: "1" }).total)
  })
})

describe("paging through the URL", () => {
  it("round-trips the page param to a cursor and back", () => {
    const params = parseNodeParams({ page: "3", state: "serving" })
    const query = toNodesQuery(params, null)
    expect(query.cursor).toBe("o50")
    const page = nodesPage(query)
    expect(page.offset).toBe(50)
    expect(pageOfCursor(page.prev_cursor)).toBe("2")
    expect(pageOfCursor(page.next_cursor)).toBe("4")
    expect(pageOfCursor(cursorOfPage(1))).toBe("")
    expect(toNodesQuery({ ...NODE_PARAMS }, null).cursor).toBeUndefined()
    expect(toNodesQuery(params, "o25").cursor).toBe("o25")
  })
})

describe("jobs", () => {
  it("lists the running job, cancels it, and keeps it in the history", async () => {
    const job = launchJob("rotate-certs", "eu-west") as LiveJob
    vi.setSystemTime(T0 + 5_000)
    expect(runningJob()?.id).toBe(job.id)
    expect(launchJob("rebalance", "us-west")).toHaveProperty("conflict")
    const api = routeApi()
    expect((await api.jobs()).running?.id).toBe(job.id)
    const { job: cancelled } = await api.cancelJob(job.id)
    expect(cancelled).toMatchObject({ state: "failed", cancelled: true })
    vi.setSystemTime(T0 + 60_000)
    expect((await api.jobs()).running).toBeNull()
    expect(jobHistory()[0]).toMatchObject({ id: job.id, state: "cancelled" })
    expect(cancelJob(job.id)).toMatchObject({ status: 409 })
  })

  it("puts finished jobs at the top of the history", () => {
    const job = launchJob("rebalance", "us-west") as LiveJob
    vi.setSystemTime(T0 + 60_000)
    expect(jobHistory()[0]).toMatchObject({ id: job.id, state: "done" })
  })
})

describe("notifications", () => {
  it("has seeded transitions and adds the store's", async () => {
    const first = notifications()
    expect(first.items.some((n) => n.kind === "down")).toBe(true)
    expect(first.items.some((n) => n.kind === "recovered")).toBe(true)
    expect(first.unread).toBe(5)
    const name = byState("serving")[0]
    bulk("drain", [name])
    vi.setSystemTime(T0 + DRAIN_MS)
    const after = notifications()
    expect(after.items[0]).toMatchObject({
      kind: "drained",
      node: name,
      href: `/demo/nodes/${name}`,
    })
    expect(after.items[1].kind).toBe("draining")
    expect(after.unread).toBe(7)
    for (const item of after.items) expect(item.href).toMatch(/^\/demo\//)
    const api = routeApi()
    expect(await api.markNotificationsRead([after.items[0].id])).toEqual({
      unread: 6,
    })
    expect(await api.markNotificationsRead()).toEqual({ unread: 0 })
  })
})

describe("validation", () => {
  it("checks IPv4 strictly and keeps sample values out of the copy", () => {
    expect(isIPv4("10.20.4.17")).toBe(true)
    for (const bad of [
      "10.20.300.1",
      "10.020.4.1",
      "1.2.3",
      "1.2.3.4.5",
      " 1.2.3.4",
    ])
      expect(isIPv4(bad)).toBe(false)
    const errors = validateNode({
      ...good,
      name: "bad",
      address: "10.20.300.1",
    })
    for (const error of errors)
      expect(error.msg).not.toMatch(/e\.g\.|\d+\.\d+\.\d+/)
    expect(validateNode({ ...good, name: "fra-edge-42" })[0].msg).toBe(
      "The site in the name must be one of ams or lon."
    )
    expect(regionOfName("fra-edge-42")).toBe("eu-central")
    const node = NODES[0]
    expect(
      validateNode(
        { ...good, region: "us-east", address: node.address },
        node.name
      )[0]
    ).toMatchObject({ loc: ["body", "region"] })
  })
})

// The typed client over the route handlers, as the browser would call them.
type Handler = (
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) => Promise<Response>

function call(handler: Handler, path: string[], init?: RequestInit) {
  return handler(new Request(`http://x/mock-backend/${path.join("/")}`, init), {
    params: Promise.resolve({ path }),
  })
}

function routeApi() {
  const handlers: Record<string, Handler> = { GET, POST, PUT, DELETE }
  const fetcher: Fetcher = async <T>(
    path: string,
    init?: RequestInit
  ): Promise<T> => {
    const url = new URL(path, "http://x")
    const response = await handlers[init?.method ?? "GET"](
      new Request(`http://x/mock-backend${url.pathname}${url.search}`, init),
      {
        params: Promise.resolve({
          path: url.pathname.split("/").filter(Boolean).map(decodeURIComponent),
        }),
      }
    )
    if (!response.ok)
      throw new Error(`${response.status} ${await response.text()}`)
    return (response.status === 204 ? undefined : await response.json()) as T
  }
  return createDemoApi(fetcher)
}
