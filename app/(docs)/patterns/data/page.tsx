import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { FreshnessExample } from "@/components/examples/freshness"
import { JobProgressExample } from "@/components/examples/job-progress"
import { JobsScreen } from "@/components/examples/jobs-screen"
import { PageFreshness } from "@/components/examples/page-freshness"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DEMO_NOW, JOB_HISTORY } from "@/lib/demo-data"
import {
  ago,
  bytes,
  compact,
  decimal,
  dur,
  fullStamp,
  interval,
  num,
  percent,
  ratio,
  slot,
  until,
} from "@/lib/format"

export const metadata: Metadata = { title: "Data and polling" }

const iso = (offset: number) => new Date(DEMO_NOW + offset * 1000).toISOString()

const SAMPLES: [string, string, string][] = [
  ["num(1284903)", num(1284903), num(null)],
  ["compact(1284903)", compact(1284903), compact(undefined)],
  ["decimal(3.14159, 2)", decimal(3.14159, 2), decimal(null)],
  ["percent(0.962)", percent(0.962), percent(Number.NaN)],
  ["bytes(73400320)", bytes(73400320), bytes(null)],
  ["dur(3905)", dur(3905), dur(null)],
  ["ratio(0.123)", ratio(0.123), ratio(null)],
  ["interval(21600)", interval(21600), interval(null)],
  ["slot(iso, now)", slot(iso(0), DEMO_NOW), slot(null, DEMO_NOW)],
  ["ago(−312s, now)", ago(iso(-312), DEMO_NOW), ago(null, DEMO_NOW)],
  ["until(+250s, now)", until(iso(250), DEMO_NOW), until(iso(-5), DEMO_NOW)],
  ["fullStamp(iso)", fullStamp(iso(0)), fullStamp(iso(0), "minute")],
]

export default function DataPage() {
  return (
    <DocPage
      title="Data and polling"
      lead="How a screen gets its data: rendered on the server first, then kept live in the browser, with the URL as the state and long work as a job. One fetch wrapper, one polling hook, one set of formatters."
    >
      <DocSection
        id="flow"
        title="Server first, then live"
        description={
          <>
            The page is a Server Component: it reads the URL, awaits the first
            answer through <code>serverDemoApi</code> (over{" "}
            <code>backend()</code>, straight to <code>BACKEND_URL</code>) and
            hands it to a client view. The view calls <code>useLive</code> with
            that payload as <code>initial</code>: the first paint has data, no
            skeleton, and polling takes over from there. A failed first load
            isn’t fatal; the view shows the error and keeps trying.
          </>
        }
      >
        <Code
          lang="bash"
          code={`page.tsx (server)   await serverApi.nodes(query)        →  first page, rendered
   └ <NodeList initial={first} initialKey={key}>         (client)
        useSearchState  →  filters in the URL
        useLive(fetch, { key, initial, every: 30_000 })  →  polls /api/nodes…
        <Freshness updatedAt loading onRefresh />`}
        />
        <Source file="app/demo/(panel)/nodes/page.tsx" />
        <NextLink href="/patterns/list-page" label="The list page, live" />
      </DocSection>

      <DocSection
        id="api"
        title="One typed API, two fetchers"
        description={
          <>
            <code>createDemoApi(fetch)</code> builds every call once. The
            browser gets it over <code>request</code> (same-origin{" "}
            <code>/api</code>, the proxy route, then <code>BACKEND_URL</code>);
            Server Components over <code>backend</code>. <code>request()</code>{" "}
            sets JSON only for string bodies, joins your AbortSignal with a 60s
            timeout, turns FastAPI’s <code>detail</code> (422 arrays included)
            into one line, and keeps the raw detail for{" "}
            <code>fieldErrors()</code>.
          </>
        }
      >
        <Source file="lib/demo-api.ts" />
        <Source file="lib/demo-server-api.ts" />
        <Source file="lib/api.ts" />
      </DocSection>

      <DocSection
        id="poll"
        title="usePoll and useLive"
        description={
          <>
            Polling, not sockets. <code>usePoll</code> keeps the last good value
            during a refresh, aborts a superseded request, drops answers that
            arrive out of order, pauses in a hidden tab, and reports{" "}
            <code>updatedAt</code> for Freshness and <code>requestedAt</code>{" "}
            for local edits: keep an edit until a poll <em>sent</em> after it
            lands, not one that merely arrived after it. <code>useLive</code>{" "}
            seeds it with the server’s payload while the key is still the one
            that payload was fetched for.
          </>
        }
      >
        <Example file="components/examples/freshness.tsx">
          <FreshnessExample />
        </Example>
        <Source file="hooks/use-poll.ts" />
        <Source file="hooks/use-live.ts" />
      </DocSection>

      <DocSection
        id="server-freshness"
        title="Freshness on a server-rendered page"
        description={
          <>
            A page with no client fetch of its own (the dashboard) refreshes
            with <code>router.refresh()</code>: the server renders again and
            client state stays. The same Freshness shows how old the render is.
          </>
        }
      >
        <Example file="components/examples/page-freshness.tsx">
          <PageFreshness />
        </Example>
      </DocSection>

      <DocSection
        id="url"
        title="The URL is the state"
        description={
          <>
            Filters, sort and page live in the URL, so Back, reload and a shared
            link restore the view. <code>useSearchState</code> writes with{" "}
            <code>history.replaceState</code> (no navigation, no history entry
            per keystroke, no scroll jump) and returns the values just written
            until <code>useSearchParams</code> catches up. The view reading it
            sits inside <code>&lt;Suspense&gt;</code>. Server pages parse the
            same params (lib/demo-filters.ts), so both ask the same question.{" "}
            <code>useCursorPager(filtersKey)</code> keeps the cursor stack and
            goes back to page one when the filters change.
          </>
        }
      >
        <Source file="hooks/use-search-state.ts" />
      </DocSection>

      <DocSection
        id="jobs"
        title="Long work is a job"
        description={
          <>
            Anything that can outlast a proxy timeout (a rollout, a rotation)
            answers <code>202</code> with a job. <code>useJob</code> polls it
            until done or failed, slows down while it is <code>waiting</code> or
            the tab is hidden, and calls <code>onSettled</code> once.{" "}
            <code>JobProgress</code> is a live region: a screen reader hears the
            state change, not every percent. Below, a real 202 from the mock
            backend; a rollout to AP South fails at about 70% on purpose.
          </>
        }
      >
        <Example
          file="components/examples/jobs-screen.tsx"
          bleed
          className="p-4 sm:p-6"
        >
          <JobsScreen history={JOB_HISTORY} />
        </Example>
        <Example file="components/examples/job-progress.tsx">
          <JobProgressExample />
        </Example>
      </DocSection>

      <DocSection
        id="format"
        title="lib/format.ts"
        description="Each formatter has two outputs: the value and the missing case. The missing case is never zero."
      >
        <div className="overflow-clip surface">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead>Call</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Missing / edge</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SAMPLES.map(([call, value, missing]) => (
                <TableRow key={call}>
                  <TableCell className="font-mono text-xs">{call}</TableCell>
                  <TableCell>{value}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {missing}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Never Date.now() during render.",
              why: "Measure against the server’s now (PanelProvider; DEMO_NOW here), or SSR and hydration disagree.",
            },
            {
              rule: "Pick a poll interval to match how fast the data changes.",
              why: "A fleet overview 15–30s, a running job 1–2s, settings never. A hidden tab doesn’t poll.",
            },
            {
              rule: "Pass the AbortSignal through.",
              why: "usePoll hands one to the fetcher: give it to request() so a superseded or unmounted poll is cancelled, not just ignored.",
            },
            {
              rule: "Types live next to the API, in one place.",
              why: "Mirror the backend’s contract in one module the factory imports, or generate it; never re-declare a type per screen.",
            },
          ]}
        />
        <DesignRef section="Components › Data and logic" />
      </DocSection>
    </DocPage>
  )
}
