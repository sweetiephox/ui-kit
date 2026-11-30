import type { Metadata } from "next"
import { ArrowRightIcon } from "lucide-react"

import { Code, Source } from "@/components/docs/code"
import { DesignRef, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { LinkButton } from "@/components/kit/link-button"
import { RowLink } from "@/components/kit/row-link"

export const metadata: Metadata = { title: "Screens" }

const SCREENS = [
  {
    href: "/demo",
    title: "Overview",
    pattern: "/patterns/dashboard",
    body: "Header with Freshness, a stat strip whose cells open the filtered list, what needs attention, then a threshold chart, sessions by region, a time series and versions.",
    sketch: [
      "▣ edgeboard │ Fleet / Overview    ◐",
      "Fleet overview        updated 4s ↻",
      "│ 118 │ 84k │ 7 │ 12 │",
      "Needs attention ▮▮ ▮▮ ▮▮",
      "┌ p95 ─────────┐┌ regions ┐",
      "└──────────────┘└─────────┘",
    ],
  },
  {
    href: "/demo/nodes",
    title: "List",
    pattern: "/patterns/list-page",
    body: "Filter bar with facet counts in the URL, a server-paged table with cursor Pager, Columns menu, selection and the bulk bar.",
    sketch: [
      "Nodes            ↻ [+ Enrol node]",
      "(All 135)(serving 118)(down 4)",
      "[Name…] [Region ▾] [Role ▾] ☐ cert",
      "☐ node      state   sessions …",
      "☐ node      state   sessions …",
      "1–25 of 135          ‹ Newer Older ›",
    ],
  },
  {
    href: "/demo/nodes/ams-edge-02",
    title: "Detail",
    pattern: "/patterns/detail-page",
    body: "Back, a mono title with its badges, Edit and Drain, the facts strip, then sections beside a sticky properties aside.",
    sketch: [
      "‹ Back to Nodes",
      "ams-edge-02 ⧉ [serving] edge",
      "                   [Edit][Drain] ⋯",
      "│ sessions │ load │ handshake │ …",
      "Probes ▮▮▮▯▮▮▮▮   ┌ Properties ┐",
      "History …         └────────────┘",
    ],
  },
  {
    href: "/demo/nodes/new",
    title: "Create",
    pattern: "/patterns/create-edit",
    body: "One column of fieldsets, client checks on blur, the server’s 422 under its field, the FormBar and the leave guard.",
    sketch: [
      "‹ All nodes",
      "Enrol node",
      "Identity  Name [ams-edge-09]",
      "Network   Address [10.20.4.17]",
      "──────────────────────────────",
      "2 fields to fix   [Cancel][Enrol]",
    ],
  },
  {
    href: "/demo/nodes/ams-edge-02/edit",
    title: "Edit",
    pattern: "/patterns/create-edit",
    body: "The same form with the name fixed. Save stays disabled until something changed.",
    sketch: [
      "‹ Back to ams-edge-02",
      "Edit ams-edge-02",
      "Region [EU West ▾] Role [edge ▾]",
      "Capacity [2000] sessions",
      "──────────────────────────────",
      "No changes.        [Cancel][Save]",
    ],
  },
  {
    href: "/demo/jobs",
    title: "Jobs",
    pattern: "/patterns/data",
    body: "Start a rollout or a certificate rotation: a 202 and a job that useJob follows to done or failed. A rollout to AP South fails on purpose.",
    sketch: [
      "Jobs",
      "┌ Start a job ──────────────┐",
      "│ [Rotate ▾] [EU West ▾] ▶  │",
      "│ ◌ Rotation 42% ▓▓▓▓░░░░░  │",
      "└───────────────────────────┘",
      "Recent jobs  done · failed …",
    ],
  },
  {
    href: "/demo/settings",
    title: "Settings",
    pattern: "/patterns/settings",
    body: "Grouped cards of rows, a sticky save aside with old → new, a review dialog, the server’s 422 on its row.",
    sketch: [
      "Settings   (Probes)(Retention)(Alerts)",
      "┌ Probes ─────────┐┌ Save ────┐",
      "│ every [600] s   ││ 2 changes│",
      "│ slow  [120] ms  ││ 600 → 300│",
      "└─────────────────┘│ [Review] │",
      "┌ Retention ──────┐└──────────┘",
    ],
  },
  {
    href: "/demo/nodes/does-not-exist",
    title: "Not found",
    pattern: "/patterns/states",
    body: "A backend 404 on a detail route: the route’s not-found.tsx, its title as the h1, a way back.",
    sketch: [
      "",
      "            ⊘",
      "    No node by that name",
      "  It may have been deleted, or",
      "     the link has a typo.",
      "         [All nodes]",
    ],
  },
]

export default function LayoutsPage() {
  return (
    <DocPage
      title="Screens"
      lead={
        <p>
          The demo panel, <span className="font-mono text-sm">edgeboard</span>,
          is a fictional console for an edge fleet: 135 nodes in five regions,
          the jobs that roll them out, and the panel’s settings. It is built
          only from the kit, on the mock backend, and every screen below is
          live. There is no sign-in screen: access is the proxy’s mTLS. The
          source is in <code className="font-mono text-sm">app/demo</code>.
        </p>
      }
    >
      <DocSection
        id="screens"
        title="The screens"
        description="Open one, resize the window, tab through it, press ⌘K. Each links to the pattern page that explains it."
      >
        <ul className="grid gap-4 sm:grid-cols-2">
          {SCREENS.map((screen) => (
            <li
              key={screen.href}
              // A column whose body takes the spare height, so the href and the
              // "How it’s built" footer sit at the bottom of every card in a row.
              className="group row-host flex h-full flex-col gap-3 surface p-4"
            >
              <RowLink
                href={screen.href}
                label={`Open the ${screen.title} screen`}
              />
              <pre
                aria-hidden
                className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-[0.65rem] leading-snug text-muted-foreground"
              >
                {screen.sketch.join("\n")}
              </pre>
              <span className="flex items-center justify-between gap-2 font-medium">
                <span>{screen.title}</span>
                <ArrowRightIcon
                  className="size-4 text-muted-foreground group-hover:text-foreground"
                  aria-hidden
                />
              </span>
              <span className="flex-1 text-sm text-muted-foreground">
                {screen.body}
              </span>
              <span className="text-xs text-muted-foreground">
                <span className="font-mono">{screen.href}</span>
              </span>
              <LinkButton
                href={screen.pattern}
                variant="ghost"
                size="xs"
                className="-ml-2 w-fit"
              >
                How it’s built
              </LinkButton>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="shell"
        title="The shell"
        description={
          <>
            <code>AppShell</code> wraps the shadcn Sidebar: the product mark on
            top, grouped nav with attention badges, the operator at the foot. A
            slim top bar holds the sidebar toggle, the breadcrumb (Fleet / Nodes
            / Enrol node), the ⌘K button and the theme toggle. It collapses to
            an icon rail (⌘B) and becomes a sheet on phones. Only the content
            under the top bar scrolls.
          </>
        }
      >
        <Source file="app/demo/(panel)/layout.tsx" />
      </DocSection>

      <DocSection id="routes" title="Route layout">
        <Code
          lang="bash"
          code={`app/
  layout.tsx              fonts, ThemeProvider, TooltipProvider, Toaster
  not-found.tsx
  api/[...path]/route.ts  forwards /api/* to BACKEND_URL
  healthz/route.ts        the container's health check
  (panel)/
    layout.tsx            <PanelProvider> + <AppShell>
    loading.tsx           <PageSkeleton> shaped like the overview
    error.tsx             <ErrorState> + reset
    not-found.tsx
    page.tsx              overview (Server Component, one request)
    nodes/page.tsx        list: first page on the server, then useLive
    nodes/loading.tsx
    nodes/new/page.tsx
    nodes/[name]/page.tsx          detail
    nodes/[name]/loading.tsx
    nodes/[name]/not-found.tsx
    nodes/[name]/edit/page.tsx
    jobs/page.tsx         202 + useJob
    settings/page.tsx`}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Group the sidebar, and keep it to about eight links.",
              why: "Group by what the operator watches (Fleet) versus how the panel runs (Panel). A panel that needs a tree is two panels.",
            },
            {
              rule: "Sidebar links are sections, never actions or sub-pages.",
              why: "“Enrol node” is a page under /nodes/new, reached from a button on the Nodes list. Nodes stays lit and the breadcrumb shows the chain.",
            },
            {
              rule: "Badges in the sidebar are counts that need action.",
              why: "Nodes down, degraded or with a lapsing certificate. Not totals: “135 nodes” is a stat, not a badge.",
            },
            {
              rule: "Every page starts with a PageHeader.",
              why: "Title, one line of context, and actions on the right. A detail page adds Back and a mono title.",
            },
            {
              rule: "Every route group has loading, error and not-found.",
              why: "Shaped like the page they stand in for, so nothing jumps when the real page arrives.",
            },
          ]}
        />
        <DesignRef section="Spacing and layout" />
      </DocSection>
    </DocPage>
  )
}
