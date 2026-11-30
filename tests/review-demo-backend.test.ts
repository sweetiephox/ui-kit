// @vitest-environment node
/**
 * The demo backend's lifecycle and settings rules (review findings 2, 22–27).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PUT } from "@/app/mock-backend/[...path]/route"
import {
  PROVISION_MS,
  act,
  createNode,
  drainTimesOut,
  getSettings,
  jobAt,
  launchJob,
  nodesPage,
  overview,
  resetDemoStore,
  saveSettings,
  storeNode,
  storeNodes,
  updateNode,
  validateNode,
  validateSettings,
  webhookProblem,
  type LiveJob,
  type NodeInput,
} from "@/lib/demo-backend"
import { DEMO_NOW, NODES } from "@/lib/demo-data"

const T0 = Date.parse("2026-11-21T12:00:00Z")

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(T0)
  resetDemoStore()
})
afterEach(() => vi.useRealTimers())

const inputOf = (name: string): NodeInput => {
  const node = storeNode(name)!
  return {
    name: node.name,
    region: node.region,
    role: node.role,
    address: node.address,
    capacity: node.capacity,
    team: node.team,
    tags: node.tags,
    note: node.note,
  }
}

describe("settings saves against a revision (2)", () => {
  it("two pages that read the same revision both keep their own change", () => {
    const read = getSettings()
    // Tab one: Slow after 120 → 175.
    const first = saveSettings({ ...read, slowAfterMs: 175 })
    expect(first.ok).toBe(true)
    // Tab two sends its whole stale form with retention 30 → 31.
    const second = saveSettings({ ...read, keepProbesDays: 31 })
    expect(second.ok).toBe(true)
    expect(getSettings()).toMatchObject({
      slowAfterMs: 175,
      keepProbesDays: 31,
    })
    expect(getSettings().revision).toBe(read.revision + 2)
  })

  it("an edit to a setting someone else changed meanwhile is a conflict", () => {
    const read = getSettings()
    saveSettings({ ...read, slowAfterMs: 175 })
    const clash = saveSettings({ ...read, slowAfterMs: 150 })
    expect(clash).toEqual({
      ok: false,
      message: expect.stringContaining("slowAfterMs"),
    })
    expect(getSettings().slowAfterMs).toBe(175)
  })

  it("the same value as someone else's is no conflict", () => {
    const read = getSettings()
    saveSettings({ ...read, slowAfterMs: 175 })
    expect(saveSettings({ ...read, slowAfterMs: 175 }).ok).toBe(true)
  })

  it("an unknown revision is refused, and nothing changes", () => {
    const before = getSettings()
    const result = saveSettings({ ...before, revision: 999, slowAfterMs: 175 })
    expect(result.ok).toBe(false)
    expect(getSettings()).toEqual(before)
  })

  it("the route answers 409 with the message", async () => {
    const read = getSettings()
    saveSettings({ ...read, slowAfterMs: 175 })
    const response = await PUT(
      new Request("http://x/mock-backend/settings", {
        method: "PUT",
        body: JSON.stringify({ ...read, slowAfterMs: 150 }),
      }),
      { params: Promise.resolve({ path: ["settings"] }) }
    )
    expect(response.status).toBe(409)
    expect((await response.json()).detail).toMatch(/Someone else changed/)
  })
})

describe("undo of a drain puts the node back as it was (22)", () => {
  it("a degraded node resumes degraded, with its telemetry", () => {
    const node = NODES.find(
      (n) => n.state === "degraded" && !drainTimesOut(n.name)
    )!
    const before = structuredClone(storeNode(node.name)!)
    expect(act(node.name, "drain").ok).toBe(true)
    vi.setSystemTime(T0 + 5_000)
    expect(act(node.name, "resume").ok).toBe(true)
    const back = storeNode(node.name)!
    expect(back.state).toBe("degraded")
    expect(back.sessions).toBe(before.sessions)
    expect(back.latencyMs).toBe(before.latencyMs)
    expect(back.bandwidthMbps).toBe(before.bandwidthMbps)
  })

  it("a second undo after someone resumed is refused", () => {
    const name = NODES.find((n) => n.state === "serving")!.name
    act(name, "drain")
    expect(act(name, "resume").ok).toBe(true)
    expect(act(name, "resume")).toMatchObject({ ok: false })
  })
})

describe("restore resumes a pending provisioning (23)", () => {
  const fresh: NodeInput = {
    name: "ams-edge-42",
    region: "eu-west",
    role: "edge",
    address: "10.99.0.1",
    capacity: 1000,
    team: "core",
    tags: [],
    note: "",
  }

  it("restored after the deadline: serving at once", () => {
    createNode(fresh)
    expect(act(fresh.name, "delete").ok).toBe(true)
    vi.setSystemTime(T0 + PROVISION_MS + 5_000)
    expect(act(fresh.name, "restore").ok).toBe(true)
    expect(storeNode(fresh.name)?.state).toBe("serving")
  })

  it("restored before the deadline: serves when it comes", () => {
    createNode(fresh)
    act(fresh.name, "delete")
    vi.setSystemTime(T0 + 5_000)
    act(fresh.name, "restore")
    expect(storeNode(fresh.name)?.state).toBe("provisioning")
    vi.setSystemTime(T0 + PROVISION_MS + 1)
    expect(storeNode(fresh.name)?.state).toBe("serving")
  })
})

describe("the certificate warning follows the setting (24)", () => {
  const within = (days: number) =>
    storeNodes().filter(
      (n) => Date.parse(n.certExpiresAt) - DEMO_NOW < days * 86_400_000
    ).length

  it("overview count, its filter and its copy agree after a save", () => {
    expect(overview()).toMatchObject({
      certWarnDays: 14,
      expiringCerts: within(14),
    })
    saveSettings({ ...getSettings(), certWarnDays: 60 })
    const data = overview()
    expect(data.certWarnDays).toBe(60)
    expect(data.expiringCerts).toBe(within(60))
    expect(data.expiringCerts).toBeGreaterThan(within(14))
    expect(nodesPage({ expiring: "1" }).total).toBe(data.expiringCerts)
  })
})

describe("a job keeps the fleet size it started on (25)", () => {
  it("counts the live region at launch, and keeps that count", () => {
    const seed = NODES.filter((n) => n.region === "eu-west").length
    createNode({
      name: "ams-edge-42",
      region: "eu-west",
      role: "edge",
      address: "10.99.0.1",
      capacity: 1000,
      team: "core",
      tags: [],
      note: "",
    })
    const job = launchJob("rotate-certs", "eu-west") as LiveJob
    expect(job.progress.total).toBe(seed + 1)
    act("ams-edge-42", "delete")
    expect(jobAt(job.id, T0 + 600_000)?.progress).toEqual({
      done: seed + 1,
      total: seed + 1,
    })
  })
})

describe("load is the true ratio, recomputed only by capacity (26)", () => {
  const busy = () =>
    NODES.find(
      (n) => n.state === "serving" && (n.sessions ?? 0) > 100 && n.load !== null
    )!

  it("an unrelated edit leaves the load alone", () => {
    const node = busy()
    const load = storeNode(node.name)!.load
    updateNode(node.name, { ...inputOf(node.name), note: "changed" })
    expect(storeNode(node.name)!.load).toBe(load)
  })

  it("a capacity under the sessions held reads over 100%, never 99%", () => {
    const node = busy()
    const capacity = Math.max(50, Math.floor(node.sessions! / 2))
    expect(
      validateNode({ ...inputOf(node.name), capacity }, node.name)
    ).toEqual([])
    updateNode(node.name, { ...inputOf(node.name), capacity })
    expect(storeNode(node.name)!.load).toBe(node.sessions! / capacity)
    expect(storeNode(node.name)!.load).toBeGreaterThan(1)
  })
})

describe("the webhook must be a usable https URL (27)", () => {
  it.each([
    ["https://", false],
    ["http://hooks.example.net/x", false],
    ["hooks.example.net", false],
    ["https://hooks.example.net/ops", true],
    ["", true],
  ])("%s → usable: %s", (value, ok) => {
    expect(webhookProblem(value) === null).toBe(ok)
    expect(validateSettings({ alertWebhook: value }).length === 0).toBe(ok)
  })
})
