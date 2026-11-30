/**
 * Deterministic sample data for the showcase: a fictional VPN / edge fleet
 * ("edgeboard"). Nodes serve client sessions in a handful of regions; jobs
 * roll out versions and rotate certificates. Fixed clock and seeded
 * randomness, so the server and the client render the same thing.
 */

import { defineStatuses } from "@/components/kit/status-badge"

export const DEMO_NOW = Date.parse("2026-10-10T12:00:00Z")

/** A node's state, mapped onto the five tones once. */
export const NODE_STATUS = defineStatuses({
  serving: { tone: "ok", label: "serving" },
  degraded: { tone: "warn", label: "degraded" },
  draining: { tone: "info", label: "draining", busy: true },
  provisioning: { tone: "info", label: "provisioning", busy: true },
  down: { tone: "danger", label: "down" },
  maintenance: { tone: "neutral", label: "maintenance" },
})

/** One health probe's verdict. */
export const PROBE_STATUS = defineStatuses({
  passed: { tone: "ok", label: "passed" },
  slow: { tone: "warn", label: "slow" },
  failed: { tone: "danger", label: "failed" },
  running: { tone: "info", label: "running", busy: true },
  skipped: { tone: "neutral", label: "skipped" },
})

/** A background job's state (rollouts, certificate rotation). */
export const JOB_STATUS = defineStatuses({
  queued: { tone: "neutral", label: "queued" },
  running: { tone: "info", label: "running", busy: true },
  done: { tone: "ok", label: "done" },
  failed: { tone: "danger", label: "failed" },
  cancelled: { tone: "neutral", label: "cancelled" },
})

export type NodeState = keyof typeof NODE_STATUS
export type ProbeState = keyof typeof PROBE_STATUS
export type JobStateName = keyof typeof JOB_STATUS

export const REGIONS = [
  { id: "eu-west", label: "EU West", sites: ["ams", "lon"] },
  { id: "eu-central", label: "EU Central", sites: ["fra", "waw"] },
  { id: "us-east", label: "US East", sites: ["nyc", "iad"] },
  { id: "us-west", label: "US West", sites: ["sfo"] },
  { id: "ap-south", label: "AP South", sites: ["sgp", "bom"] },
] as const

export type Region = (typeof REGIONS)[number]["id"]

/** A region's one display name ("EU West"); the id ("eu-west") is for URLs and the API. */
export function regionLabel(id: string): string {
  return REGIONS.find((region) => region.id === id)?.label ?? id
}
/** The region a node's name puts it in (its site prefix), or null. */
export function regionOfName(name: string): Region | null {
  const site = name.split("-")[0]
  return (
    REGIONS.find((region) => (region.sites as readonly string[]).includes(site))
      ?.id ?? null
  )
}

/**
 * A strict dotted-quad IPv4 address: four numbers 0–255, no leading zeros,
 * nothing around them. The form and the mock backend share it.
 */
export function isIPv4(value: string): boolean {
  const parts = value.split(".")
  return (
    parts.length === 4 &&
    parts.every(
      (part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255
    )
  )
}

export const ROLES = ["edge", "relay", "exit"] as const
export type Role = (typeof ROLES)[number]
export const TEAMS = ["core", "edge-ops", "partners"] as const
export type Team = (typeof TEAMS)[number]

export type Probe = {
  id: number
  at: string
  latencyMs: number | null
  state: ProbeState
}

export type NodeEvent = {
  id: number
  at: string
  by: string
  what: string
}

export type FleetNode = {
  name: string
  region: Region
  role: Role
  state: NodeState
  version: string
  address: string
  /** Client sessions right now; null while the node doesn't report. */
  sessions: number | null
  capacity: number
  /** Share of capacity in use, 0–1. */
  load: number | null
  latencyMs: number | null
  bandwidthMbps: number | null
  certExpiresAt: string
  lastSeenAt: string | null
  team: Team
  tags: string[]
  note: string
  /** Probes every 10 minutes, oldest first (the detail page's strip). */
  probes: Probe[]
  /** Changes to the node, newest first. */
  events: NodeEvent[]
}

/** The list endpoint's row: no probes or history. */
export type NodeSummary = Omit<FleetNode, "probes" | "events">

export function seeded(seed: number) {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const VERSIONS = ["2.14.1", "2.14.1", "2.14.1", "2.13.4", "2.15.0-rc1"]
const OPERATORS = ["a.ivanova", "m.okafor", "j.lindqvist", "deploy-bot"]
const TAG_POOL = [
  "ipv6",
  "wireguard",
  "bare-metal",
  "spot",
  "canary",
  "dual-stack",
]
const CAPACITY: Record<Role, number> = { edge: 2000, relay: 800, exit: 1200 }

const iso = (ms: number) => new Date(ms).toISOString()

function pickState(roll: number): NodeState {
  if (roll < 0.035) return "down"
  if (roll < 0.09) return "degraded"
  if (roll < 0.11) return "draining"
  if (roll < 0.125) return "provisioning"
  if (roll < 0.145) return "maintenance"
  return "serving"
}

function buildProbes(random: () => number, state: NodeState, base: number) {
  const probes: Probe[] = []
  for (let index = 0; index < 36; index++) {
    const at = DEMO_NOW - (36 - index) * 600_000
    const roll = random()
    let probe: ProbeState =
      roll < 0.04 ? "failed" : roll < 0.1 ? "slow" : "passed"
    if (index >= 33 && state === "down") probe = "failed"
    if (index >= 34 && state === "degraded") probe = "slow"
    if (state === "maintenance" && index >= 30) probe = "skipped"
    probes.push({
      id: index + 1,
      at: iso(at),
      state: probe,
      latencyMs:
        probe === "failed" || probe === "skipped"
          ? null
          : Math.round(
              base * (probe === "slow" ? 2.6 + random() : 0.8 + random() * 0.4)
            ),
    })
  }
  return probes
}

function buildEvents(random: () => number, name: string, version: string) {
  const events: NodeEvent[] = []
  let at = DEMO_NOW - Math.floor(random() * 6 + 1) * 3_600_000
  const lines = [
    `Version ${version} rolled out`,
    "Certificate rotated",
    "Capacity raised to the role default",
    "Drained for kernel upgrade",
    "Returned to service",
    "Note edited",
    `Enrolled as ${name}`,
  ]
  for (let index = 0; index < lines.length; index++) {
    events.push({
      id: index + 1,
      at: iso(at),
      by: OPERATORS[Math.floor(random() * OPERATORS.length)],
      what: lines[index],
    })
    at -= Math.floor(2 + random() * 9) * 86_400_000
  }
  return events
}

function buildNodes(): FleetNode[] {
  const random = seeded(17)
  const nodes: FleetNode[] = []
  let ip = 10
  for (const region of REGIONS) {
    for (const site of region.sites) {
      for (const role of ROLES) {
        const count = role === "edge" ? 8 : role === "relay" ? 3 : 4
        for (let n = 1; n <= count; n++) {
          const name = `${site}-${role}-${String(n).padStart(2, "0")}`
          const state = pickState(random())
          const capacity = CAPACITY[role]
          const reporting = state !== "down" && state !== "provisioning"
          const load = reporting ? Math.min(0.99, 0.15 + random() * 0.8) : null
          const sessions =
            load === null
              ? null
              : Math.round(capacity * load * (state === "draining" ? 0.2 : 1))
          const latency = 12 + Math.round(random() * 40)
          const version = VERSIONS[Math.floor(random() * VERSIONS.length)]
          const tags = TAG_POOL.filter(() => random() < 0.3)
          ip += 1
          nodes.push({
            name,
            region: region.id,
            role,
            state,
            version,
            address: `10.${20 + (ip >> 8)}.${ip & 255}.${10 + n}`,
            sessions,
            capacity,
            load,
            latencyMs: reporting ? latency : null,
            bandwidthMbps:
              sessions === null
                ? null
                : Math.round(sessions * (1.5 + random() * 2)),
            certExpiresAt: iso(
              DEMO_NOW + Math.floor(random() * 90 - 5) * 86_400_000
            ),
            lastSeenAt:
              state === "provisioning"
                ? null
                : iso(
                    DEMO_NOW -
                      Math.floor(random() * (state === "down" ? 5400 : 50)) *
                        1000
                  ),
            team: TEAMS[Math.floor(random() * TEAMS.length)],
            tags,
            note:
              state === "maintenance"
                ? "Disk replacement booked with the provider."
                : "",
            probes: buildProbes(random, state, latency),
            events: buildEvents(random, name, version),
          })
        }
      }
    }
  }
  return nodes
}

/** The fleet: 135 nodes across five regions. */
export const NODES: FleetNode[] = buildNodes()

export function nodeByName(name: string) {
  return NODES.find((node) => node.name === name)
}

export function summaryOf(node: FleetNode): NodeSummary {
  const { probes, events, ...summary } = node
  void probes
  void events
  return summary
}

/** Nodes that need someone: down, degraded, or a certificate about to lapse. */
export function needsAttention(node: NodeSummary) {
  return (
    node.state === "down" ||
    node.state === "degraded" ||
    Date.parse(node.certExpiresAt) - DEMO_NOW < 7 * 86_400_000
  )
}

/** Sessions per hour across the fleet, for the time-series examples. */
export const THROUGHPUT = (() => {
  const random = seeded(99)
  return Array.from({ length: 48 }, (_, index) => {
    const at = new Date(DEMO_NOW - (47 - index) * 3600 * 1000)
    const daily = Math.sin(((at.getUTCHours() - 6) / 24) * Math.PI * 2)
    const eu = Math.round(42_000 + daily * 14_000 + random() * 6_000)
    const us = Math.round(18_000 + daily * 5_000 + random() * 3_000)
    return { at: at.toISOString(), eu, us }
  })
})()

/** p95 handshake latency per hour (ms), for the threshold chart. */
export const HANDSHAKE_P95 = (() => {
  const random = seeded(7)
  return Array.from({ length: 24 }, (_, index) => {
    const spike = index >= 17 && index <= 19 ? 140 + random() * 60 : 0
    return {
      at: new Date(DEMO_NOW - (23 - index) * 3600 * 1000).toISOString(),
      value: Math.round(70 + random() * 30 + spike),
    }
  })
})()

export const CONCURRENCY = [
  { label: "EU West · edge", value: 3_640, max: 4_000 },
  { label: "EU Central · edge", value: 2_210, max: 4_000 },
  { label: "US East · edge", value: 1_180, max: 4_000 },
  { label: "AP South · relay", value: 905, max: 1_600 },
]

/** One past background job, for the jobs screen's history. */
export type JobRecord = {
  id: string
  kind: JobKind
  target: string
  state: JobStateName
  startedAt: string
  seconds: number | null
  by: string
  summary: string
}

export const JOB_KINDS = {
  rollout: { label: "Roll out 2.15.0", noun: "Rollout", seconds: 24 },
  "rotate-certs": {
    label: "Rotate certificates",
    noun: "Rotation",
    seconds: 14,
  },
  rebalance: { label: "Rebalance sessions", noun: "Rebalance", seconds: 10 },
} as const

export type JobKind = keyof typeof JOB_KINDS

export const JOB_HISTORY: JobRecord[] = (() => {
  const random = seeded(31)
  const kinds = Object.keys(JOB_KINDS) as JobKind[]
  return Array.from({ length: 14 }, (_, index) => {
    const kind = kinds[index % kinds.length]
    const failed = index === 3 || index === 9
    const region = REGIONS[index % REGIONS.length]
    return {
      id: `j-${String(4_100 - index)}`,
      kind,
      target: region.id,
      state: failed ? ("failed" as const) : ("done" as const),
      startedAt: iso(
        DEMO_NOW -
          (index + 1) * 5 * 3_600_000 -
          Math.floor(random() * 3_000_000)
      ),
      seconds: Math.round(60 + random() * 900),
      by: OPERATORS[index % OPERATORS.length],
      summary: failed
        ? `${region.sites[0]}-edge-03 refused the new image: disk full.`
        : `${8 + Math.floor(random() * 20)} nodes updated.`,
    }
  })
})()

/** One client session, for the VirtualTable example (20,000 of them). */
export type PeerSession = {
  id: string
  client: string
  node: string
  region: Region
  rxBytes: number
  txBytes: number
  seenAt: string
}

const CLIENT_KINDS = [
  "laptop",
  "phone",
  "router",
  "tablet",
  "build-agent",
  "kiosk",
]

let sessions: PeerSession[] | null = null

/**
 * 20,000 sessions, the same on server and client (seeded, `DEMO_NOW`).
 * Built once, on first use.
 */
export function peerSessions(): PeerSession[] {
  if (sessions) return sessions
  const random = seeded(2026)
  sessions = Array.from({ length: 20_000 }, (_, index) => {
    const node = NODES[Math.floor(random() * NODES.length)]
    const kind = CLIENT_KINDS[Math.floor(random() * CLIENT_KINDS.length)]
    return {
      id: `s-${String(100_000 + index * 7).padStart(7, "0")}`,
      client: `${kind}-${1 + (index % 413)}`,
      node: node.name,
      region: node.region,
      rxBytes: Math.floor(random() * random() * 4e9),
      txBytes: Math.floor(random() * random() * 6e8),
      seenAt: iso(DEMO_NOW - Math.floor(random() * 72) * 3_600_000),
    }
  })
  return sessions
}
