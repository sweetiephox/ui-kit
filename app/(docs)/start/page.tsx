import type { Metadata } from "next"

import { Code } from "@/components/docs/code"
import { DocPage, DocSection, Rules } from "@/components/docs/doc"

export const metadata: Metadata = { title: "New panel checklist" }

const STEPS = [
  {
    id: "scaffold",
    title: "1. Create the project",
    description:
      "The same command this project was made with: Next 16, Tailwind v4, Base UI primitives and the b5fybI theme. Don’t add components or edit anything yet.",
    code: `cd <where-your-projects-live>
npx shadcn@4.23.0 create -t next -p b5fybI -n <name> --no-monorepo`,
    lang: "bash",
  },
  {
    id: "copy",
    title: "2. Copy the kit in, check it, commit",
    description:
      "One script, run once, from the same parent directory. It copies every file in the kit’s kit.manifest.json from the kit’s HEAD commit: the kit files (components/kit, components/ui with our edits, the hooks, lib, globals.css and kit.css, the /api proxy and /healthz, next.config.ts, the lint rules and design-rule tests) and the scaffold the panel owns from then on (kit.config.ts, the root layout with the Toaster, app/panel.css, a starter app/(panel)/ with AppShell, vitest.config.ts, Dockerfile and compose.yml with the name and port filled in, a kit-diff workflow, AGENTS.md, CLAUDE.md, GEMINI.md, DESIGN.md). It installs the kit’s packages at its exact versions and writes .kit/lock.json: commit it. PORT is the host port compose publishes on 127.0.0.1. The optional --example list adds a working list page (app/(panel)/items, its typed API, stub data) and a dev-only stub backend, as the panel’s own files, so there is something to copy and something to develop against. If a step fails (npm, say), run the same command again: it checks everything before writing and resumes where it stopped, at the same kit commit. Later updates come from bin/kit-sync.mjs (docs/kit-sync.md).",
    code: `<path-to-the-kit>/bin/new-panel <name> <name> <PORT> --example list
cd <name>
npm run typecheck && npm run lint && npm test && npm run build
git add -A && git commit -m "Panel from ui-kit"

# the example, against its stub backend: open /items
BACKEND_URL=http://127.0.0.1:3000/mock-backend npm run dev`,
    lang: "bash",
  },
  {
    id: "shell",
    title: "3. Name it and lay out the sections",
    description:
      "new-panel wrote this layout; set the name and icon in kit.config.ts (lucide first, or bin/icon add from the kit’s extra sets when lucide has nothing that fits) and fill in NAV. Sections in labelled groups. Only sections go in the nav; create, edit and detail pages live under a section’s path and show up in the breadcrumb. Icons are passed as elements, so a server layout can hand them to the client nav.",
    code: `// app/(panel)/layout.tsx  (new-panel deleted app/page.tsx; app/(panel)/page.tsx is "/")
import { cookies } from "next/headers"
import { LayoutDashboardIcon, ServerIcon, SettingsIcon, WaypointsIcon } from "lucide-react"
import { AppShell, type NavGroup } from "@/components/kit/app-shell"

const NAV: NavGroup[] = [
  {
    label: "Fleet",
    items: [
      { href: "/", label: "Overview", icon: <LayoutDashboardIcon /> },
      { href: "/nodes", label: "Nodes", icon: <ServerIcon /> },
    ],
  },
  { label: "Panel", items: [{ href: "/settings", label: "Settings", icon: <SettingsIcon /> }] },
]

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const sidebar = (await cookies()).get("sidebar_state")?.value
  return (
    <AppShell product="<name>" icon={WaypointsIcon} nav={NAV} defaultOpen={sidebar !== "false"}>
      {children}
    </AppShell>
  )
}`,
    lang: "tsx",
  },
  {
    id: "vocabulary",
    title: "4. Declare the status vocabulary once",
    description:
      "Map every state the backend can return onto a tone, with a label in the backend’s own words. Read backend strings with statusOf(), so a state added later shows as unknown instead of breaking a row.",
    code: `// lib/statuses.ts
import { defineStatuses } from "@/components/kit/status-badge"

export const POOL = defineStatuses({
  serving:    { tone: "ok", label: "serving" },
  refreshing: { tone: "info", label: "refreshing", busy: true },
  stale:      { tone: "warn", label: "stale" },
  failing:    { tone: "danger", label: "failing" },
  empty:      { tone: "neutral", label: "empty" },
})

// <StatusBadge look={statusOf(POOL, pool.state)} />`,
    lang: "tsx",
  },
  {
    id: "api",
    title: "5. Type the API once, for both sides",
    description:
      "One factory over a Fetcher, so the browser (request → same-origin /api → the proxy route → BACKEND_URL) and Server Components (backend → BACKEND_URL directly) share every path and type. BACKEND_URL is read at runtime from compose.yml.",
    code: `// lib/panel-api.ts
import { query, request, segment, type Fetcher } from "@/lib/api"

export function createApi(fetch: Fetcher) {
  return {
    pools: (q: PoolsQuery, init?: { signal?: AbortSignal }) =>
      fetch<Page<Pool>>(\`/pools\${query(q)}\`, init),
    refresh: (name: string) =>
      fetch<void>(\`/pools/\${segment(name)}/refresh\`, { method: "POST" }),
  }
}
export const api = createApi(request)

// lib/panel-server-api.ts  ("server-only")
export const serverApi = createApi(backend)

// local dev against a backend:
//   BACKEND_URL=http://127.0.0.1:8000 npm run dev`,
    lang: "tsx",
  },
  {
    id: "first-screen",
    title: "6. Build the first screen from a pattern",
    description:
      "Most panels start with a list: rename the example’s items to your entity, or copy the list-page pattern (a Server Component page that fetches page one, a client view with FilterBar, ListTable and Pager), then the detail page it links to. The route group’s loading.tsx, error.tsx and not-found.tsx are already there from new-panel; error.tsx retries with a fresh request and says the backend is down in plain words.",
    code: `app/(panel)/
  layout.tsx            AppShell (step 3)
  loading.tsx           <PageSkeleton …/>
  error.tsx             <ErrorState error={error} onRetry={refresh + reset} …/>
  not-found.tsx         <EmptyState titleAs="h1" …/>
  items/page.tsx        await serverItemsApi.items(query) → <ItemList initial={…} />   (--example list)
  items/item-list.tsx   useLive + FilterBar + ListTable + Pager
  pools/[name]/page.tsx await serverApi.pool(name) ?? notFound()

# patterns/list-page and patterns/detail-page show both, live.`,
    lang: "bash",
  },
  {
    id: "deploy",
    title: "7. Run it behind the access proxy",
    description:
      "The copied compose.yml and Dockerfile are hardened already: USER 65534, limits, read-only rootfs, /healthz, the port published on 127.0.0.1 only. Access is decided at the proxy: a panel for people is an mTLS site, the proxy passes the verified identity in the header named by kit.config.ts operatorHeader, and the app does nothing about auth. The proxy also proves itself with X-Proxy-Secret: set PROXY_SECRET in the panel’s env_file (in production a panel without it answers 503 to everything but /healthz) and have the proxy send it, in Caddy with header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET}.",
    code: `IMAGE=<registry>/<name>:<tag> docker compose up -d
curl -fsS http://127.0.0.1:<PORT>/healthz`,
    lang: "bash",
  },
]

export default function StartPage() {
  return (
    <DocPage
      title="New panel checklist"
      lead="From an empty directory to a panel that looks like the others. Seven steps (docs/new-panel.md in the kit has the same seven, in detail), then the rules that keep it that way."
    >
      {STEPS.map((step) => (
        <DocSection
          key={step.id}
          id={step.id}
          title={step.title}
          description={step.description}
        >
          <Code code={step.code} lang={step.lang} />
        </DocSection>
      ))}

      <DocSection
        id="before-done"
        title="Before calling it done"
        description="The definition of done for every panel."
      >
        <Rules
          items={[
            {
              rule: "Build, typecheck, lint and tests pass.",
              why: "Run all four before every commit, and in CI on every pull request; a panel that fails one is not done.",
            },
            {
              rule: "Looked at at 375, 768 and 1280 wide, light and dark.",
              why: "Below md the sidebar becomes a sheet. Tables hide columns or scroll inside their frame; the page itself never scrolls sideways.",
            },
            {
              rule: "Tabbed through it.",
              why: "Every control has a visible ring (ring-3 ring-ring/50). Menus and dialogs trap and return focus.",
            },
            {
              rule: "Loading, empty and error designed for each screen.",
              why: "Skeleton on first load only, Freshness on refresh, ErrorState above stale data rather than instead of it.",
            },
            {
              rule: "No login screen, no secrets in NEXT_PUBLIC_*.",
              why: "The proxy’s mTLS is the access control. BACKEND_TOKEN stays on the server, in an env_file outside the repo.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
