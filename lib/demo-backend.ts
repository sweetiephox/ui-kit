/**
 * The mock backend's logic, kept out of the route file so it can be
 * unit-tested. Showcase only: real panels point BACKEND_URL at their service.
 *
 * Shaped like a FastAPI service: cursor paging (`next_cursor`), `-field`
 * sorts, comma lists for multi-value filters, 422 `detail` arrays for field
 * errors, and 202 + a job for long work.
 *
 * Writes stick: an in-memory store per server process, overlaid on the seed
 * data (`resetDemoStore()` starts it over). Every read goes through it.
 */
import {
  DEMO_NOW,
  JOB_HISTORY,
  JOB_KINDS,
  NODES,
  NODE_STATUS,
  REGIONS,
  ROLES,
  TEAMS,
  THROUGHPUT,
  HANDSHAKE_P95,
  isIPv4,
  needsAttention,
  regionLabel,
  regionOfName,
  summaryOf,
  type FleetNode,
  type JobKind,
  type JobRecord,
  type NodeState,
  type NodeSummary,
  type Region,
  type Role,
  type Team,
} from "@/lib/demo-data"

export type Facets = Record<string, Record<string, number>>

// ─── The store ──────────────────────────────────────────────────────────────

/** A notification, for the header bell (the kit's `Notification` plus a tone). */
export type DemoNotification = {
  id: string
  /** ISO time on the demo clock (`DEMO_NOW` + the server's uptime). */
  at: string
  tone: "ok" | "warn" | "danger" | "info" | "neutral"
  kind:
    | "down"
    | "degraded"
    | "recovered"
    | "draining"
    | "drained"
    | "serving"
    | "enrolled"
    | "deleted"
    | "restored"
  /** The node it is about. */
  node: string
  title: string
  body: string
  /** Same-origin path to the node (the list, for a deleted node). */
  href: string
  read: boolean
}

/** What a node was before a drain, put back by resume (or its Undo). */
type BeforeDrain = Pick<
  FleetNode,
  "state" | "sessions" | "latencyMs" | "bandwidthMbps"
>

/**
 * A deleted node and the lifecycle it was in, so restore resumes it: a
 * pending provisioning deadline (real ms) and the state before a drain.
 */
type Deleted = {
  node: FleetNode
  at: string
  provisionAt?: number
  before?: BeforeDrain
}

type Store = {
  /** Real ms when the store was made: the demo clock's zero. */
  born: number
  nodes: FleetNode[]
  /** Each node's place in the list (seed order, new ones after): restore puts it back there. */
  rank: Map<string, number>
  deleted: Map<string, Deleted>
  /** Drains started here: sessions at the start and when (real ms). */
  drains: Map<string, { from: number; at: number }>
  /** The state and telemetry before a drain, given back by resume. */
  before: Map<string, BeforeDrain>
  /** Nodes enrolled here, and when (real ms) they start serving. */
  provisioning: Map<string, number>
  notifications: DemoNotification[]
  read: Set<string>
  /** Jobs started here (stateless ids, see `jobAt`). */
  jobs: string[]
  /** Cancelled jobs: id → real ms of the cancel. */
  cancelled: Map<string, number>
  settings: PanelSettings
  /** Earlier settings by revision, to tell a save's own edits from stale values. */
  settingsHistory: Map<number, SettingsValues>
  seq: number
}

/** A drain moves every session off a node in this long. */
export const DRAIN_MS = 20_000
/** An enrolled node serves after this long. */
export const PROVISION_MS = 15_000
const KEEP_DELETED = 50
const KEEP_NOTIFICATIONS = 30
const SEEDED_UNREAD = 5
const OPERATOR = "operator"

const STORE = Symbol.for("edgeboard.demo-store")
type Holder = { [STORE]?: Store }

function makeStore(): Store {
  return {
    born: Date.now(),
    nodes: structuredClone(NODES),
    rank: new Map(NODES.map((node, index) => [node.name, index])),
    deleted: new Map(),
    drains: new Map(),
    before: new Map(),
    provisioning: new Map(),
    notifications: seededNotifications(),
    read: new Set(),
    jobs: [],
    cancelled: new Map(),
    settings: { ...DEFAULT_SETTINGS },
    settingsHistory: new Map([
      [DEFAULT_SETTINGS.revision, valuesOf(DEFAULT_SETTINGS)],
    ]),
    seq: 0,
  }
}

/** The store, kept on globalThis so dev reloads don't wipe it. */
function store(): Store {
  const holder = globalThis as Holder
  holder[STORE] ??= makeStore()
  return holder[STORE]
}

/** Back to the seed data (tests; a fresh server starts there too). */
export function resetDemoStore() {
  ;(globalThis as Holder)[STORE] = makeStore()
}

/** The demo clock: `DEMO_NOW` plus the server's uptime, in ms. */
export function demoNow(now = Date.now()) {
  return DEMO_NOW + Math.max(0, now - store().born)
}
const demoIso = (now = Date.now()) => new Date(demoNow(now)).toISOString()

function notify(
  node: string,
  kind: DemoNotification["kind"],
  tone: DemoNotification["tone"],
  title: string,
  body: string,
  now = Date.now()
) {
  const s = store()
  s.seq += 1
  s.notifications.unshift({
    id: `n-${s.seq}`,
    at: demoIso(now),
    tone,
    kind,
    node,
    title,
    body,
    href: kind === "deleted" ? "/demo/nodes" : `/demo/nodes/${node}`,
    read: false,
  })
  s.notifications.length = Math.min(s.notifications.length, 200)
}

function logEvent(node: FleetNode, what: string, now = Date.now()) {
  const id = Math.max(0, ...node.events.map((event) => event.id)) + 1
  node.events.unshift({ id, at: demoIso(now), by: OPERATOR, what })
}

/** Time-based changes: drains empty out, enrolled nodes start serving. */
function tick(now = Date.now()) {
  const s = store()
  for (const [name, drain] of s.drains) {
    const node = s.nodes.find((n) => n.name === name)
    if (!node || node.state !== "draining") {
      s.drains.delete(name)
      continue
    }
    const left = Math.round(
      drain.from * Math.max(0, 1 - (now - drain.at) / DRAIN_MS)
    )
    node.sessions = left
    if (node.load !== null) node.load = left / node.capacity
    if (node.bandwidthMbps !== null) node.bandwidthMbps = Math.round(left * 2.5)
    if (left === 0) {
      s.drains.delete(name)
      notify(
        name,
        "drained",
        "info",
        `${name} is drained`,
        "No sessions left: it can be deleted or resumed.",
        Math.min(now, drain.at + DRAIN_MS)
      )
    }
  }
  for (const [name, ready] of s.provisioning) {
    if (now < ready) continue
    s.provisioning.delete(name)
    const node = s.nodes.find((n) => n.name === name)
    if (!node || node.state !== "provisioning") continue
    Object.assign(node, {
      state: "serving",
      sessions: 0,
      load: 0,
      latencyMs: 18,
      bandwidthMbps: 0,
      lastSeenAt: demoIso(ready),
    })
    logEvent(node, "Provisioned: serving", ready)
    notify(
      name,
      "serving",
      "ok",
      `${name} is serving`,
      `Provisioned in ${regionLabel(node.region)}.`,
      ready
    )
  }
}

/** Every node, live (after `tick`), in seed order with new ones last. */
export function storeNodes(now = Date.now()): FleetNode[] {
  tick(now)
  return store().nodes
}

/** One node by name, or undefined (deleted or never there). */
export function storeNode(name: string, now = Date.now()) {
  return storeNodes(now).find((node) => node.name === name)
}

// ─── Lists ──────────────────────────────────────────────────────────────────

export type NodesPage = {
  items: NodeSummary[]
  total: number
  /** The rows skipped before this page (the cursor's offset). */
  offset: number
  next_cursor: string | null
  prev_cursor: string | null
  facets: {
    state: Record<string, number>
    region: Record<string, number>
    role: Record<string, number>
  }
}

export type NodesQuery = {
  q?: string
  /** One state or a comma list: `down,degraded`. */
  state?: string
  region?: string
  role?: string
  team?: string
  expiring?: string
  /** "1": only nodes that need attention (`needsAttention`). */
  attention?: string
  sort?: string
  /** `o<offset>`, from `next_cursor` / `prev_cursor` / `cursorOfPage`. */
  cursor?: string
  limit?: string
}

const SORTS = [
  "name",
  "state",
  "severity",
  "region",
  "sessions",
  "load",
  "latency",
  "cert",
] as const
type SortField = (typeof SORTS)[number]

const STATE_ORDER = Object.keys(NODE_STATUS) as NodeState[]

/** Worst first: what `sort=severity` and the attention list use. */
export const SEVERITY_ORDER: readonly NodeState[] = [
  "down",
  "degraded",
  "provisioning",
  "draining",
  "maintenance",
  "serving",
]

const sortValue: Record<
  SortField,
  (node: NodeSummary) => string | number | null
> = {
  name: (node) => node.name,
  state: (node) => STATE_ORDER.indexOf(node.state),
  severity: (node) => SEVERITY_ORDER.indexOf(node.state),
  region: (node) => node.region,
  sessions: (node) => node.sessions,
  load: (node) => node.load,
  latency: (node) => node.latencyMs,
  cert: (node) => Date.parse(node.certExpiresAt),
}

const list = (value: string | undefined) =>
  value ? value.split(",").filter(Boolean) : []

/**
 * Space-separated terms, all of which must match (AND). A term with `*` or
 * `?` is a glob on the name; otherwise a substring of the name, address,
 * tags or note. Case-insensitive.
 */
function matcher(q: string) {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return () => true
  const tests = terms.map((term) => {
    if (/[*?]/.test(term)) {
      // A wildcard matcher, not a RegExp: `*a*a*a…!` made the RegExp backtrack
      // for about a second per name (ReDoS). Capped at 64 characters.
      const glob = term.slice(0, 64)
      return (node: NodeSummary) => globMatch(glob, node.name.toLowerCase())
    }
    return (node: NodeSummary) =>
      node.name.toLowerCase().includes(term) ||
      node.address.includes(term) ||
      node.note.toLowerCase().includes(term) ||
      node.tags.some((tag) => tag.toLowerCase().includes(term))
  })
  return (node: NodeSummary) => tests.every((test) => test(node))
}

type Filter = (node: NodeSummary) => boolean

/** Expires within the saved warning window (Settings › Warn before expiry). */
function certExpiring(node: NodeSummary) {
  const days = store().settings.certWarnDays
  return Date.parse(node.certExpiresAt) - DEMO_NOW < days * 86_400_000
}

function filtersOf(query: NodesQuery): Record<string, Filter> {
  const states = list(query.state)
  const regions = list(query.region)
  const roles = list(query.role)
  const teams = list(query.team)
  return {
    q: matcher(query.q ?? ""),
    state: (node) => !states.length || states.includes(node.state),
    region: (node) => !regions.length || regions.includes(node.region),
    role: (node) => !roles.length || roles.includes(node.role),
    team: (node) => !teams.length || teams.includes(node.team),
    expiring: (node) => query.expiring !== "1" || certExpiring(node),
    attention: (node) => query.attention !== "1" || needsAttention(node),
  }
}

function tally(nodes: NodeSummary[], key: "state" | "region" | "role") {
  const out: Record<string, number> = {}
  for (const node of nodes) out[node[key]] = (out[node[key]] ?? 0) + 1
  return out
}

const bySeverity = (a: NodeSummary, b: NodeSummary) =>
  SEVERITY_ORDER.indexOf(a.state) - SEVERITY_ORDER.indexOf(b.state) ||
  a.name.localeCompare(b.name)

/** One page of nodes. A facet counts with every filter but its own. */
export function nodesPage(query: NodesQuery): NodesPage {
  const all = storeNodes().map(summaryOf)
  const filters = filtersOf(query)
  const except = (skip: string) =>
    all.filter((node) =>
      Object.entries(filters).every(([key, test]) => key === skip || test(node))
    )
  const matching = except("")

  const raw = query.sort ?? "name"
  const desc = raw.startsWith("-")
  const field = (SORTS as readonly string[]).includes(raw.replace(/^-/, ""))
    ? (raw.replace(/^-/, "") as SortField)
    : "name"
  const value = sortValue[field]
  const sorted = matching.toSorted((a, b) => {
    const left = value(a)
    const right = value(b)
    // Missing values sort last either way.
    if (left === null || right === null)
      return left === right
        ? a.name.localeCompare(b.name)
        : left === null
          ? 1
          : -1
    const order =
      typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right))
    return (desc ? -order : order) || a.name.localeCompare(b.name)
  })

  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25))
  const offset = Math.max(0, Number(query.cursor?.replace(/^o/, "")) || 0)
  const items = sorted.slice(offset, offset + limit)
  const next = offset + limit < sorted.length ? `o${offset + limit}` : null
  const prev = offset > 0 ? `o${Math.max(0, offset - limit)}` : null
  return {
    items,
    total: sorted.length,
    offset,
    next_cursor: next,
    prev_cursor: prev,
    facets: {
      state: tally(except("state"), "state"),
      region: tally(except("region"), "region"),
      role: tally(except("role"), "role"),
    },
  }
}

export type Overview = {
  total: number
  sessions: number
  capacity: number
  states: Record<string, number>
  /** The worst nodes that need attention, at most 8 (`sort=severity`). */
  attention: NodeSummary[]
  /** Every node that needs attention: the `attention=1` filter's total. */
  attentionTotal: number
  regions: {
    id: Region
    label: string
    sessions: number
    capacity: number
    nodes: number
  }[]
  versions: { version: string; nodes: number }[]
  throughput: typeof THROUGHPUT
  handshake: typeof HANDSHAKE_P95
  /** Certificates expiring within `certWarnDays`: the `expiring=1` filter's total. */
  expiringCerts: number
  /** The saved warning window, in days, for the overview's copy. */
  certWarnDays: number
}

export const ATTENTION_SHOWN = 8

export function overview(): Overview {
  const all = storeNodes().map(summaryOf)
  const versions = new Map<string, number>()
  for (const node of all)
    versions.set(node.version, (versions.get(node.version) ?? 0) + 1)
  const attention = all.filter(needsAttention).toSorted(bySeverity)
  return {
    total: all.length,
    sessions: all.reduce((sum, node) => sum + (node.sessions ?? 0), 0),
    capacity: all.reduce((sum, node) => sum + node.capacity, 0),
    states: tally(all, "state"),
    attention: attention.slice(0, ATTENTION_SHOWN),
    attentionTotal: attention.length,
    regions: REGIONS.map((region) => {
      const nodes = all.filter((node) => node.region === region.id)
      return {
        id: region.id,
        label: region.label,
        nodes: nodes.length,
        sessions: nodes.reduce((sum, node) => sum + (node.sessions ?? 0), 0),
        capacity: nodes.reduce((sum, node) => sum + node.capacity, 0),
      }
    }),
    versions: [...versions]
      .map(([version, nodes]) => ({ version, nodes }))
      .toSorted((a, b) => b.nodes - a.nodes),
    throughput: THROUGHPUT,
    handshake: HANDSHAKE_P95,
    expiringCerts: all.filter(certExpiring).length,
    certWarnDays: store().settings.certWarnDays,
  }
}

// ─── Writes ─────────────────────────────────────────────────────────────────

/** What the create and edit forms send. */
export type NodeInput = {
  name: string
  region: Region
  role: Role
  address: string
  capacity: number
  team: Team
  tags: string[]
  note: string
}

type ValidationError = { loc: string[]; msg: string; type: string }

export const NODE_NAME = /^[a-z]{3}-(edge|relay|exit)-\d{2}$/

/**
 * The server's own checks, the ones a form can't make alone: a name or an
 * address another node already has. `editing` is the node being edited.
 * The copy names the rule, never a sample value (DESIGN §13).
 */
export function validateNode(
  input: Partial<NodeInput>,
  editing?: string
): ValidationError[] {
  const errors: ValidationError[] = []
  const add = (field: string, msg: string) =>
    errors.push({ loc: ["body", field], msg, type: "value_error" })
  const nodes = storeNodes()
  const validRegion = REGIONS.some((region) => region.id === input.region)

  if (editing === undefined) {
    if (!input.name || !NODE_NAME.test(input.name))
      add(
        "name",
        "Use the site, the role and a two-digit number, joined by hyphens."
      )
    else if (nodes.some((node) => node.name === input.name))
      add("name", `A node named ${input.name} already exists.`)
    else if (validRegion && regionOfName(input.name) !== input.region)
      add(
        "name",
        `The site in the name must be one of ${regionSites(input.region)}.`
      )
  } else if (validRegion && regionOfName(editing) !== input.region) {
    const home = regionOfName(editing)
    add(
      "region",
      home
        ? `This node's site is in ${regionLabel(home)}.`
        : "Pick the region the node's site is in."
    )
  }
  if (!validRegion) add("region", "Pick a region.")
  if (!input.role || !(ROLES as readonly string[]).includes(input.role))
    add("role", "Pick a role.")
  if (!input.team || !(TEAMS as readonly string[]).includes(input.team))
    add("team", "Pick the owning team.")
  if (!isIPv4(input.address ?? ""))
    add("address", "Four numbers from 0 to 255, separated by dots.")
  else {
    const holder = nodes.find(
      (node) => node.address === input.address && node.name !== editing
    )
    if (holder) add("address", `Already assigned to ${holder.name}.`)
  }
  if (
    typeof input.capacity !== "number" ||
    !Number.isInteger(input.capacity) ||
    input.capacity < 50 ||
    input.capacity > 5000
  )
    add("capacity", "Between 50 and 5,000 sessions.")
  return errors
}

function sitesOf(region: string | undefined): readonly string[] {
  return REGIONS.find((r) => r.id === region)?.sites ?? []
}

function regionSites(region: string | undefined) {
  const sites = sitesOf(region)
  return sites.length ? sites.join(" or ") : "the region's sites"
}

/** Enrol a node (validate first): it provisions, then serves. */
export function createNode(input: NodeInput, now = Date.now()): FleetNode {
  const s = store()
  tick(now)
  const node: FleetNode = {
    name: input.name,
    region: input.region,
    role: input.role,
    state: "provisioning",
    version: "2.14.1",
    address: input.address,
    sessions: null,
    capacity: input.capacity,
    load: null,
    latencyMs: null,
    bandwidthMbps: null,
    certExpiresAt: new Date(demoNow(now) + 90 * 86_400_000).toISOString(),
    lastSeenAt: null,
    team: input.team,
    tags: [...(input.tags ?? [])],
    note: input.note ?? "",
    probes: [],
    events: [],
  }
  logEvent(node, `Enrolled as ${node.name}`, now)
  s.nodes.push(node)
  s.rank.set(node.name, NODES.length + s.rank.size)
  s.provisioning.set(node.name, now + PROVISION_MS)
  notify(
    node.name,
    "enrolled",
    "info",
    `${node.name} enrolled`,
    `Provisioning in ${regionLabel(node.region)}: it serves in a few seconds.`,
    now
  )
  return node
}

const EDITABLE = [
  "region",
  "role",
  "address",
  "capacity",
  "team",
  "tags",
  "note",
] as const

/** Edit a node (validate first); the name never changes. */
export function updateNode(
  name: string,
  input: NodeInput,
  now = Date.now()
): FleetNode | null {
  const node = storeNode(name, now)
  if (!node) return null
  const changed = EDITABLE.filter(
    (key) => JSON.stringify(node[key]) !== JSON.stringify(input[key])
  )
  for (const key of changed) Object.assign(node, { [key]: input[key] })
  // Only a new capacity changes the load; the true ratio, never capped.
  if (
    changed.includes("capacity") &&
    node.load !== null &&
    node.sessions !== null
  )
    node.load = node.sessions / node.capacity
  if (changed.length) logEvent(node, `Edited: ${changed.join(", ")}`, now)
  return node
}

export type NodeAction = "drain" | "resume" | "delete" | "restore"

/** Why an action can't run: `short` for bulk rows, `message` for one node. */
export type Refusal = { status: number; short: string; message: string }

const sessionsText = (n: number) =>
  `${n.toLocaleString("en-US")} session${n === 1 ? "" : "s"}`

/**
 * About 1 in 4 degraded nodes, by name, never confirm a drain: the bulk
 * partial failure shows on real data. Deterministic, so it's testable.
 */
export function drainTimesOut(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 4 === 0
}

const NOTHING_TO: Partial<Record<NodeState, [string, string]>> = {
  down: ["Down", "is down"],
  provisioning: ["Still provisioning", "is still provisioning"],
  maintenance: ["In maintenance", "is in maintenance"],
}

/** The rule book: null when `action` may run on `node`. */
export function refusalOf(
  node: FleetNode | undefined,
  action: NodeAction,
  name: string
): Refusal | null {
  if (action === "restore") {
    const s = store()
    if (!s.deleted.has(name))
      return {
        status: 404,
        short: "Not recently deleted.",
        message: `No recently deleted node named ${name}.`,
      }
    if (node)
      return {
        status: 409,
        short: "A node with this name exists again.",
        message: `A node named ${name} exists again.`,
      }
    const address = s.deleted.get(name)!.node.address
    const holder = storeNodes().find((n) => n.address === address)
    if (holder)
      return {
        status: 409,
        short: `Its address is now assigned to ${holder.name}.`,
        message: `${name}'s address is now assigned to ${holder.name}.`,
      }
    return null
  }
  if (!node)
    return {
      status: 404,
      short: "No node by that name.",
      message: `No node named ${name}.`,
    }
  if (action === "delete") {
    const held = node.sessions ?? 0
    return held > 0
      ? {
          status: 409,
          short: `Still holds ${sessionsText(held)}. Drain it first.`,
          message: `${node.name} still holds ${sessionsText(held)}. Drain it first.`,
        }
      : null
  }
  if (action === "drain") {
    if (node.state === "draining")
      return {
        status: 409,
        short: "Already draining.",
        message: `${node.name} is already draining.`,
      }
    const nothing = NOTHING_TO[node.state]
    if (nothing)
      return {
        status: 409,
        short: `${nothing[0]}: nothing to drain.`,
        message: `${node.name} ${nothing[1]}: it has no sessions to drain.`,
      }
    if (node.state === "degraded" && drainTimesOut(node.name))
      return {
        status: 409,
        short: "Drain not confirmed: probe timed out.",
        message: `${node.name} didn't confirm the drain: the probe timed out.`,
      }
    return null
  }
  // resume: only a drained or drained-for-maintenance node goes back.
  if (node.state === "serving")
    return {
      status: 409,
      short: "Already serving.",
      message: `${node.name} is already serving.`,
    }
  if (node.state === "degraded")
    return {
      status: 409,
      short: "Degraded, not drained: nothing to resume.",
      message: `${node.name} is degraded, not drained: there is nothing to resume.`,
    }
  if (node.state === "down" || node.state === "provisioning")
    return {
      status: 409,
      short: `${NOTHING_TO[node.state]![0]}: nothing to resume.`,
      message: `${node.name} ${NOTHING_TO[node.state]![1]}: there is nothing to resume.`,
    }
  return null
}

export type ActionResult =
  { ok: true; node: FleetNode | null } | { ok: false; refusal: Refusal }

/** Run one action on one node, through the rule book. */
export function act(
  name: string,
  action: NodeAction,
  now = Date.now()
): ActionResult {
  const s = store()
  const node = storeNode(name, now)
  const refusal = refusalOf(node, action, name)
  if (refusal) return { ok: false, refusal }

  if (action === "restore") {
    const { node: back, provisionAt, before } = s.deleted.get(name)!
    s.deleted.delete(name)
    const rankOf = (n: string) => s.rank.get(n) ?? Infinity
    const at = s.nodes.findIndex((n) => rankOf(n.name) > rankOf(name))
    s.nodes.splice(at === -1 ? s.nodes.length : at, 0, back)
    logEvent(back, "Restored", now)
    if (before) s.before.set(name, before)
    notify(
      name,
      "restored",
      "neutral",
      `${name} restored`,
      "Back in the fleet as it was.",
      now
    )
    // Its provisioning picks up where it was: serving now if the deadline passed.
    if (provisionAt !== undefined) {
      s.provisioning.set(name, Math.max(provisionAt, now))
      tick(now)
    }
    return { ok: true, node: back }
  }
  const live = node!
  if (action === "delete") {
    s.nodes.splice(s.nodes.indexOf(live), 1)
    s.drains.delete(name)
    const provisionAt = s.provisioning.get(name)
    s.provisioning.delete(name)
    const before = s.before.get(name)
    s.before.delete(name)
    s.deleted.set(name, { node: live, at: demoIso(now), provisionAt, before })
    if (s.deleted.size > KEEP_DELETED)
      s.deleted.delete(s.deleted.keys().next().value!)
    notify(
      name,
      "deleted",
      "neutral",
      `${name} deleted`,
      "Removed from the fleet. It can be restored.",
      now
    )
    return { ok: true, node: null }
  }
  if (action === "drain") {
    s.before.set(name, {
      state: live.state,
      sessions: live.sessions,
      latencyMs: live.latencyMs,
      bandwidthMbps: live.bandwidthMbps,
    })
    live.state = "draining"
    s.drains.set(name, { from: live.sessions ?? 0, at: now })
    logEvent(live, "Drain started", now)
    notify(
      name,
      "draining",
      "info",
      `${name} is draining`,
      `Sessions are moving to other nodes in ${regionLabel(live.region)}.`,
      now
    )
    return { ok: true, node: live }
  }
  // resume: back to what it was before its drain (a degraded node stays
  // degraded), so it also serves as the drain's Undo; a node drained
  // elsewhere (maintenance in the seed) comes back serving.
  s.drains.delete(name)
  const before = s.before.get(name)
  s.before.delete(name)
  const sessions = before ? before.sessions : Math.round(live.capacity * 0.4)
  Object.assign(live, {
    state: before?.state ?? "serving",
    sessions,
    load: sessions === null ? null : sessions / live.capacity,
    bandwidthMbps: before
      ? before.bandwidthMbps
      : sessions === null
        ? null
        : Math.round(sessions * 2.5),
    latencyMs: before ? before.latencyMs : (live.latencyMs ?? 20),
    lastSeenAt: demoIso(now),
  })
  logEvent(live, "Returned to service", now)
  notify(
    name,
    "recovered",
    live.state === "degraded" ? "warn" : "ok",
    `${name} is back in service`,
    live.state === "degraded"
      ? "It takes new sessions again; it is still degraded."
      : "It takes new sessions again.",
    now
  )
  return { ok: true, node: live }
}

export type BulkResult = {
  done: string[]
  failed: { name: string; error: string }[]
}

/** One action over many nodes: each one passes or fails on its own. */
export function bulk(
  action: string,
  names: readonly string[],
  now = Date.now()
): BulkResult | null {
  if (!["drain", "resume", "delete", "restore"].includes(action)) return null
  const result: BulkResult = { done: [], failed: [] }
  for (const name of new Set(names)) {
    const answer = act(name, action as NodeAction, now)
    if (answer.ok) result.done.push(name)
    else result.failed.push({ name, error: answer.refusal.short })
  }
  return result
}

/** Deleted this session and still restorable, newest first. */
export function recentlyDeleted() {
  return [...store().deleted.values()]
    .map(({ node, at }) => ({ name: node.name, at }))
    .reverse()
}

// ─── Notifications ──────────────────────────────────────────────────────────

function seededNotifications(): DemoNotification[] {
  const out: DemoNotification[] = []
  const add = (
    node: FleetNode,
    kind: DemoNotification["kind"],
    tone: DemoNotification["tone"],
    title: string,
    body: string,
    at: string
  ) =>
    out.push({
      id: `seed-${kind}-${node.name}`,
      at,
      tone,
      kind,
      node: node.name,
      title,
      body,
      href: `/demo/nodes/${node.name}`,
      read: false,
    })
  for (const node of NODES) {
    if (node.state === "down")
      add(
        node,
        "down",
        "danger",
        `${node.name} went down`,
        `Probes stopped answering. Its sessions moved to other nodes in ${regionLabel(node.region)}.`,
        node.lastSeenAt ?? new Date(DEMO_NOW).toISOString()
      )
    if (node.state === "degraded")
      add(
        node,
        "degraded",
        "warn",
        `${node.name} degraded`,
        "The last probes were slow.",
        node.probes[34]?.at ?? new Date(DEMO_NOW).toISOString()
      )
  }
  const recovered = NODES.filter(
    (node) =>
      node.state === "serving" &&
      node.probes.slice(24, 34).some((probe) => probe.state === "failed")
  ).slice(0, 3)
  for (const node of recovered) {
    const failed = node.probes.findLastIndex(
      (probe, index) => index < 34 && probe.state === "failed"
    )
    add(
      node,
      "recovered",
      "ok",
      `${node.name} recovered`,
      "Probes pass again.",
      node.probes[failed + 1].at
    )
  }
  // The newest few are unread, as on a panel someone checked earlier.
  return out
    .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((item, index) => ({ ...item, read: index >= SEEDED_UNREAD }))
}

export type NotificationsPage = {
  items: DemoNotification[]
  unread: number
  /** The demo clock now, for the bell's "4m ago". */
  now: string
}

/** The latest notifications, newest first, with read state applied. */
export function notifications(now = Date.now()): NotificationsPage {
  tick(now)
  const s = store()
  const all = s.notifications
    .map((item) => (s.read.has(item.id) ? { ...item, read: true } : item))
    .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return {
    items: all.slice(0, KEEP_NOTIFICATIONS),
    unread: all.filter((item) => !item.read).length,
    now: demoIso(now),
  }
}

/** Mark some (or, with no ids, all) notifications read. */
export function markRead(ids?: readonly string[]) {
  const s = store()
  for (const item of s.notifications)
    if (!ids || ids.includes(item.id)) s.read.add(item.id)
  return { unread: notifications().unread }
}

// ─── Settings ───────────────────────────────────────────────────────────────

export const getSettings = () => store().settings

const KEEP_SETTINGS_REVISIONS = 50

export type SettingsSave =
  { ok: true; settings: PanelSettings } | { ok: false; message: string }

/**
 * Save settings against the revision they were read at. Only the fields
 * that differ from that revision count as the save's edits, so a client
 * sending its whole form never reverts what someone else saved meanwhile.
 * An edit to a field someone else changed since is a conflict (409); so is
 * a revision too old to compare. A body without `revision` sets the fields
 * it names.
 */
export function saveSettings(input: Partial<PanelSettings>): SettingsSave {
  const s = store()
  const current = valuesOf(s.settings)
  const { revision, ...rest } = input
  const fields = SETTINGS_KEYS.filter((key) => key in rest)
  let edits = fields
  if (revision !== undefined) {
    const base = s.settingsHistory.get(revision)
    if (!base)
      return {
        ok: false,
        message:
          "Settings changed since this page read them. Reload to see the latest, then make your changes again.",
      }
    edits = fields.filter((key) => rest[key] !== base[key])
    const clashes = edits.filter(
      (key) => current[key] !== base[key] && current[key] !== rest[key]
    )
    if (clashes.length)
      return {
        ok: false,
        message: `Someone else changed ${clashes.join(", ")} since this page read them. Reload, then make your changes again.`,
      }
  }
  if (!edits.length) return { ok: true, settings: s.settings }
  const next = { ...current }
  for (const key of edits) Object.assign(next, { [key]: rest[key] })
  const nextRevision = s.settings.revision + 1
  s.settings = { ...next, revision: nextRevision }
  s.settingsHistory.set(nextRevision, next)
  s.settingsHistory.delete(nextRevision - KEEP_SETTINGS_REVISIONS)
  return { ok: true, settings: s.settings }
}

/** The editable values: every setting but the revision. */
export type SettingsValues = Omit<PanelSettings, "revision">

const SETTINGS_KEYS = [
  "probeIntervalSec",
  "slowAfterMs",
  "downAfterFailures",
  "keepProbesDays",
  "keepEventsDays",
  "certWarnDays",
  "alertWebhook",
  "alertOnDegraded",
  "autoDrain",
] as const satisfies readonly (keyof SettingsValues)[]

function valuesOf(settings: PanelSettings): SettingsValues {
  const { revision: _revision, ...values } = settings
  void _revision
  return values
}

export type PanelSettings = {
  /** Bumped by every save that changes something; send it back with a save. */
  revision: number
  probeIntervalSec: number
  slowAfterMs: number
  downAfterFailures: number
  keepProbesDays: number
  keepEventsDays: number
  certWarnDays: number
  alertWebhook: string
  alertOnDegraded: boolean
  autoDrain: boolean
}

export const DEFAULT_SETTINGS: PanelSettings = {
  revision: 0,
  probeIntervalSec: 600,
  slowAfterMs: 120,
  downAfterFailures: 3,
  keepProbesDays: 30,
  keepEventsDays: 365,
  certWarnDays: 14,
  alertWebhook: "https://hooks.example.net/ops/edgeboard",
  alertOnDegraded: false,
  autoDrain: true,
}

/** Server-side checks on Settings (the form checks ranges itself). */
export function validateSettings(
  input: Partial<PanelSettings>
): ValidationError[] {
  const errors: ValidationError[] = []
  const add = (field: string, msg: string) =>
    errors.push({ loc: ["body", field], msg, type: "value_error" })
  const webhook = webhookProblem(input.alertWebhook)
  if (webhook) add("alertWebhook", webhook)
  if (
    typeof input.keepProbesDays === "number" &&
    typeof input.keepEventsDays === "number" &&
    input.keepEventsDays < input.keepProbesDays
  )
    add("keepEventsDays", "Keep history at least as long as probes.")
  return errors
}

/**
 * Why a webhook can't be used, or null: empty (no alerts) or an absolute
 * https:// URL with a host. The settings form mirrors it.
 */
export function webhookProblem(value: string | undefined): string | null {
  if (!value) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return "A full address, such as https:// and a host name."
  }
  if (url.protocol !== "https:") return "The webhook must use https://."
  if (!url.hostname) return "The address needs a host name after https://."
  return null
}

/**
 * A job the panel follows: `lib/job.ts`'s `Job`, plus what the screen shows.
 * A cancelled job reads `state: "failed"` with `cancelled: true` (the kit's
 * `Job` has no cancelled state, so `useJob` settles on it); the history
 * lists it as `cancelled`.
 */
export type LiveJob = {
  id: string
  kind: JobKind
  target: Region
  state: "queued" | "running" | "done" | "failed"
  progress: { done: number; total: number; error?: string | null }
  started_at: string
  finished_at: string | null
  cancelled?: boolean
}

/**
 * Jobs are stateless: the id carries the kind, the target, the start time and
 * the number of nodes it was started on (the live fleet then, so an enrolment
 * or a delete later never changes its denominator), so any server process
 * can answer for it. A rollout to ap-south fails at
 * about 70% on purpose. `launchJob` is the route's entry: it refuses a second
 * job while one runs and remembers the job for the history.
 */
export function startJob(
  kind: string,
  target: string,
  now: number
): LiveJob | ValidationError[] {
  const errors: ValidationError[] = []
  if (!(kind in JOB_KINDS))
    errors.push({
      loc: ["body", "kind"],
      msg: "Unknown job.",
      type: "value_error",
    })
  if (!REGIONS.some((region) => region.id === target))
    errors.push({
      loc: ["body", "target"],
      msg: "Pick a region.",
      type: "value_error",
    })
  if (errors.length) return errors
  const total = storeNodes().filter((node) => node.region === target).length
  return jobAt(`live.${kind}.${target}.${now}.${total}`, now)!
}

/** Start a job for real: 422 errors, a 409 message, or the job. */
export function launchJob(
  kind: string,
  target: string,
  now = Date.now()
): LiveJob | ValidationError[] | { conflict: string } {
  const running = runningJob(now)
  if (running)
    return {
      conflict: `A ${JOB_KINDS[running.kind].noun.toLowerCase()} is already running in ${regionLabel(running.target)}. Wait for it or cancel it.`,
    }
  const job = startJob(kind, target, now)
  if (!Array.isArray(job)) store().jobs.push(job.id)
  return job
}

const isLive = (job: LiveJob) =>
  job.state === "queued" || job.state === "running"

function naturalJob(id: string, now: number): LiveJob | null {
  const [prefix, kind, target, started, count, ...extra] = id.split(".")
  const start = Number(started)
  if (prefix !== "live" || !(kind in JOB_KINDS) || !Number.isFinite(start))
    return null
  const region = REGIONS.find((r) => r.id === target)
  if (!region || extra.length) return null
  // The count it started on; an id without one (older) counts the seed.
  const total =
    count === undefined
      ? NODES.filter((node) => node.region === region.id).length
      : Number(count)
  if (!Number.isInteger(total) || total < 0) return null
  const seconds = JOB_KINDS[kind as JobKind].seconds
  const elapsed = Math.max(0, (now - start) / 1000)
  const queuedFor = 1.5
  const share = Math.min(1, Math.max(0, (elapsed - queuedFor) / seconds))
  const fails = kind === "rollout" && region.id === "ap-south"
  const failedAt = 0.7
  const base = {
    id,
    kind: kind as JobKind,
    target: region.id,
    started_at: new Date(start).toISOString(),
  }
  if (elapsed < queuedFor)
    return {
      ...base,
      state: "queued",
      progress: { done: 0, total },
      finished_at: null,
    }
  if (fails && share >= failedAt)
    return {
      ...base,
      state: "failed",
      progress: {
        done: Math.floor(total * failedAt),
        total,
        error: `${region.sites[1] ?? region.sites[0]}-edge-03 refused the new image: disk full. Nodes already updated keep 2.15.0.`,
      },
      finished_at: new Date(
        start + (queuedFor + seconds * failedAt) * 1000
      ).toISOString(),
    }
  if (share >= 1)
    return {
      ...base,
      state: "done",
      progress: { done: total, total },
      finished_at: new Date(start + (queuedFor + seconds) * 1000).toISOString(),
    }
  return {
    ...base,
    state: "running",
    progress: { done: Math.floor(total * share), total },
    finished_at: null,
  }
}

export function jobAt(id: string, now: number): LiveJob | null {
  const cancelledAt = store().cancelled.get(id)
  if (cancelledAt === undefined || now < cancelledAt) return naturalJob(id, now)
  const frozen = naturalJob(id, cancelledAt)
  if (!frozen) return null
  return {
    ...frozen,
    state: "failed",
    cancelled: true,
    progress: { ...frozen.progress, error: "Cancelled." },
    finished_at: new Date(cancelledAt).toISOString(),
  }
}

/** The job running now (started here, not settled), or null. */
export function runningJob(now = Date.now()): LiveJob | null {
  for (const id of store().jobs.toReversed()) {
    const job = jobAt(id, now)
    if (job && isLive(job)) return job
  }
  return null
}

/** Cancel a running job: the job, a 404 (unknown) or a 409 (settled). */
export function cancelJob(
  id: string,
  now = Date.now()
): LiveJob | { status: number; message: string } {
  const job = jobAt(id, now)
  if (!job) return { status: 404, message: `No job ${id}.` }
  if (!isLive(job))
    return {
      status: 409,
      message: `This ${JOB_KINDS[job.kind].noun.toLowerCase()} has already finished.`,
    }
  store().cancelled.set(id, now)
  return jobAt(id, now)!
}

/** Past jobs, newest first: this session's settled ones, then the seed's. */
export function jobHistory(now = Date.now()): JobRecord[] {
  const s = store()
  const session = s.jobs
    .map((id) => jobAt(id, now))
    .filter((job): job is LiveJob => !!job && !isLive(job))
    .map((job): JobRecord => {
      const started = Date.parse(job.started_at)
      const finished = Date.parse(job.finished_at ?? job.started_at)
      const { done, total, error } = job.progress
      return {
        id: job.id,
        kind: job.kind,
        target: job.target,
        state: job.cancelled
          ? "cancelled"
          : job.state === "done"
            ? "done"
            : "failed",
        startedAt: demoIso(started),
        seconds: Math.round((finished - started) / 1000),
        by: OPERATOR,
        summary: job.cancelled
          ? `Cancelled after ${done} of ${total} nodes.`
          : job.state === "done"
            ? `${total} nodes updated.`
            : (error ?? "Failed."),
      }
    })
    .reverse()
  return [...session, ...JOB_HISTORY]
}

/** `*` and `?` against the whole string, in O(len(glob) × len(name)) at worst. */
export function globMatch(glob: string, name: string): boolean {
  let g = 0
  let n = 0
  let star = -1
  let resume = 0
  while (n < name.length) {
    if (g < glob.length && (glob[g] === "?" || glob[g] === name[n])) {
      g++
      n++
    } else if (g < glob.length && glob[g] === "*") {
      star = g++
      resume = n
    } else if (star !== -1) {
      g = star + 1
      n = ++resume
    } else return false
  }
  while (g < glob.length && glob[g] === "*") g++
  return g === glob.length
}
