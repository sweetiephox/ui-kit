/**
 * A stand-in backend for the showcase, so the demo panel exercises the real
 * chain: browser → /api proxy → BACKEND_URL. Not part of the kit; real panels
 * point BACKEND_URL at their service. The logic lives in lib/demo-backend.ts.
 *
 * Writes stick in memory for the life of the server process (create, edit,
 * drain, resume, delete, restore, settings, jobs). Known bad inputs fail on
 * purpose: see lib/demo-backend.ts.
 */
import {
  act,
  bulk,
  cancelJob,
  createNode,
  getSettings,
  jobAt,
  jobHistory,
  launchJob,
  markRead,
  nodesPage,
  notifications,
  overview,
  recentlyDeleted,
  runningJob,
  saveSettings,
  storeNode,
  updateNode,
  validateNode,
  validateSettings,
  type NodeAction,
  type NodeInput,
  type NodesQuery,
  type PanelSettings,
} from "@/lib/demo-backend"

export const dynamic = "force-dynamic"

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))
const detail = (status: number, message: unknown) =>
  Response.json({ detail: message }, { status })

type Context = { params: Promise<{ path: string[] }> }

async function body<T>(request: Request): Promise<Partial<T>> {
  try {
    return (await request.json()) as Partial<T>
  } catch {
    return {}
  }
}

// The showcase's stand-in backend. A production build answers 404 unless the
// showcase asks for it (SHOWCASE_MOCK=1, set by `npm run serve`): a deployed
// copy of the kit must not serve a writable demo API.
const off = () =>
  process.env.NODE_ENV === "production" && process.env.SHOWCASE_MOCK !== "1"
const notHere = () => Response.json({ detail: "Not Found" }, { status: 404 })

export async function GET(request: Request, { params }: Context) {
  if (off()) return notHere()
  await wait()
  const [resource, id] = (await params).path
  const search = Object.fromEntries(new URL(request.url).searchParams)
  if (resource === "overview") return Response.json(overview())
  if (resource === "settings") return Response.json(getSettings())
  if (resource === "notifications") return Response.json(notifications())
  if (resource === "nodes") {
    if (!id) return Response.json(nodesPage(search as NodesQuery))
    if (id === "deleted") return Response.json({ items: recentlyDeleted() })
    const node = storeNode(id)
    return node ? Response.json(node) : detail(404, `No node named ${id}.`)
  }
  if (resource === "jobs") {
    if (!id)
      return Response.json({ items: jobHistory(), running: runningJob() })
    const job = jobAt(id, Date.now())
    return job ? Response.json(job) : detail(404, `No job ${id}.`)
  }
  return detail(404, "Not found")
}

const NODE_ACTIONS: readonly string[] = ["drain", "resume", "restore"]

export async function POST(request: Request, { params }: Context) {
  if (off()) return notHere()
  await wait()
  const [resource, id, action] = (await params).path
  if (resource === "notifications" && id === "read") {
    const input = await body<{ ids: string[] }>(request)
    return Response.json(
      markRead(Array.isArray(input.ids) ? input.ids : undefined)
    )
  }
  if (resource === "jobs") {
    if (!id) {
      const input = await body<{ kind: string; target: string }>(request)
      const job = launchJob(input.kind ?? "", input.target ?? "")
      if (Array.isArray(job)) return detail(422, job)
      if ("conflict" in job) return detail(409, job.conflict)
      return Response.json({ job }, { status: 202 })
    }
    if (action === "cancel") {
      const job = cancelJob(id)
      return "status" in job
        ? detail(job.status, job.message)
        : Response.json({ job })
    }
    return detail(404, "Not found")
  }
  if (resource !== "nodes") return detail(404, "Not found")
  if (!id) {
    const input = await body<NodeInput>(request)
    const errors = validateNode(input)
    if (errors.length) return detail(422, errors)
    return Response.json(createNode(input as NodeInput), { status: 201 })
  }
  if (id === "bulk") {
    const input = await body<{ action: string; names: string[] }>(request)
    const result = bulk(
      input.action ?? "",
      Array.isArray(input.names) ? input.names : []
    )
    return result ? Response.json(result) : detail(422, "Unknown action.")
  }
  if (!action || !NODE_ACTIONS.includes(action)) return detail(404, "Not found")
  const answer = act(id, action as NodeAction)
  if (!answer.ok) return detail(answer.refusal.status, answer.refusal.message)
  return action === "restore"
    ? Response.json(answer.node)
    : new Response(null, { status: 204 })
}

export async function PUT(request: Request, { params }: Context) {
  if (off()) return notHere()
  await wait(400)
  const [resource, id] = (await params).path
  if (resource === "settings") {
    const input = await body<PanelSettings>(request)
    const errors = validateSettings(input)
    if (errors.length) return detail(422, errors)
    // Against the revision it was read at: 409 when someone else changed
    // the same setting meanwhile (lib/demo-backend.ts saveSettings).
    const saved = saveSettings(input)
    return saved.ok ? Response.json(saved.settings) : detail(409, saved.message)
  }
  if (resource !== "nodes" || !id) return detail(404, "Not found")
  if (!storeNode(id)) return detail(404, `No node named ${id}.`)
  const input = await body<NodeInput>(request)
  const errors = validateNode(input, id)
  if (errors.length) return detail(422, errors)
  return Response.json(updateNode(id, input as NodeInput))
}

export async function DELETE(_: Request, { params }: Context) {
  if (off()) return notHere()
  await wait()
  const [resource, id] = (await params).path
  if (resource !== "nodes" || !id) return detail(404, "Not found")
  const answer = act(id, "delete")
  if (!answer.ok) return detail(answer.refusal.status, answer.refusal.message)
  return new Response(null, { status: 204 })
}
