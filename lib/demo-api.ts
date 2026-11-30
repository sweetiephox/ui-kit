/**
 * The demo panel's typed API: the pattern every panel follows. One factory
 * over a `Fetcher`, so the browser (`request`, same-origin /api → proxy →
 * BACKEND_URL) and Server Components (`backend`, straight to BACKEND_URL)
 * share every path and type:
 *
 *   export const demoApi = createDemoApi(request)        // here, browser
 *   export const serverDemoApi = createDemoApi(backend)  // lib/demo-server-api.ts
 *
 * In this showcase BACKEND_URL points at app/mock-backend.
 */
import { query, request, segment, type Fetcher } from "@/lib/api"
import type {
  BulkResult,
  DemoNotification,
  LiveJob,
  NodeInput,
  NodesPage,
  NodesQuery,
  NotificationsPage,
  Overview,
  PanelSettings,
} from "@/lib/demo-backend"
import type { FleetNode, JobKind, JobRecord, Region } from "@/lib/demo-data"

export type {
  BulkResult,
  DemoNotification,
  LiveJob,
  NodeInput,
  NodesPage,
  NodesQuery,
  NotificationsPage,
  Overview,
  PanelSettings,
}

type Init = { signal?: AbortSignal }
/** What the list's bulk bar offers. */
export type BulkAction = "drain" | "resume" | "delete"
/** Every bulk action: `restore` undoes a `delete`, `resume` undoes a `drain`. */
export type BulkRequest = BulkAction | "restore"
/** `GET /jobs`: the history, newest first, and the job running now. */
export type JobsPage = { items: JobRecord[]; running: LiveJob | null }

export function createDemoApi(fetch: Fetcher) {
  const json = (method: string, value: unknown) => ({
    method,
    body: JSON.stringify(value),
  })
  return {
    overview: (init?: Init) => fetch<Overview>("/overview", init),
    nodes: (q: NodesQuery, init?: Init) =>
      fetch<NodesPage>(`/nodes${query(q)}`, init),
    node: (name: string, init?: Init) =>
      fetch<FleetNode>(`/nodes/${segment(name)}`, init),
    /** 201 with the new node (it provisions, then serves). */
    createNode: (input: NodeInput) =>
      fetch<FleetNode>("/nodes", json("POST", input)),
    updateNode: (name: string, input: NodeInput) =>
      fetch<FleetNode>(`/nodes/${segment(name)}`, json("PUT", input)),
    drain: (name: string) =>
      fetch<void>(`/nodes/${segment(name)}/drain`, { method: "POST" }),
    resume: (name: string) =>
      fetch<void>(`/nodes/${segment(name)}/resume`, { method: "POST" }),
    remove: (name: string) =>
      fetch<void>(`/nodes/${segment(name)}`, { method: "DELETE" }),
    /** Undo a delete from this session: the node comes back as it was. */
    restore: (name: string) =>
      fetch<FleetNode>(`/nodes/${segment(name)}/restore`, { method: "POST" }),
    /** Nodes deleted this session that `restore` can bring back. */
    recentlyDeleted: (init?: Init) =>
      fetch<{ items: { name: string; at: string }[] }>("/nodes/deleted", init),
    bulk: (action: BulkRequest, names: readonly string[]) =>
      fetch<BulkResult>("/nodes/bulk", json("POST", { action, names })),
    settings: (init?: Init) => fetch<PanelSettings>("/settings", init),
    saveSettings: (settings: PanelSettings) =>
      fetch<PanelSettings>("/settings", json("PUT", settings)),
    jobs: (init?: Init) => fetch<JobsPage>("/jobs", init),
    /** 202 with the job; 409 while another job runs. */
    startJob: (kind: JobKind, target: Region) =>
      fetch<{ job: LiveJob }>("/jobs", json("POST", { kind, target })),
    /** The cancelled job (`state: "failed"`, `cancelled: true`); 409 once settled. */
    cancelJob: (id: string) =>
      fetch<{ job: LiveJob }>(`/jobs/${segment(id)}/cancel`, {
        method: "POST",
      }),
    notifications: (init?: Init) =>
      fetch<NotificationsPage>("/notifications", init),
    /** Mark these read, or every one when `ids` is left out. */
    markNotificationsRead: (ids?: readonly string[]) =>
      fetch<{ unread: number }>(
        "/notifications/read",
        json("POST", ids ? { ids } : {})
      ),
  }
}

export type DemoApi = ReturnType<typeof createDemoApi>

export const demoApi = createDemoApi(request)
