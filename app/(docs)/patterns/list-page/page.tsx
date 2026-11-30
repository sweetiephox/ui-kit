import { Suspense } from "react"
import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { FilterBarExample } from "@/components/examples/filter-bar"
import { NodeList } from "@/components/examples/node-list"
import { PageSkeleton } from "@/components/kit/states"
import { nodesPage } from "@/lib/demo-backend"
import { NODE_PARAMS, pollKey, toNodesQuery } from "@/lib/demo-filters"

export const metadata: Metadata = { title: "List page" }

// The first page as the server would send it, computed at build time, with
// when it was read (withReadTime's `at`): its age is honest and it hydrates
// to the same text.
const FIRST = nodesPage(toNodesQuery({ ...NODE_PARAMS }, null))
const FIRST_AT = Date.now()

export default function ListPagePattern() {
  return (
    <DocPage
      title="List page"
      lead="The most-built screen in any panel: a header with the main action, a filter bar whose state lives in the URL, a server-paged table with a Pager, and bulk actions on a selection. Below is the demo’s Nodes screen, live, on 135 nodes."
    >
      <DocSection
        id="screen"
        title="The screen"
        description={
          <>
            Filter, sort, page, select a few rows and drain them. The address
            bar follows every filter, so Back from a node restores the view. The
            Columns menu hides Latency by default and remembers your choice. The
            same file is the demo’s <code>/demo/nodes</code>.
          </>
        }
      >
        <Example file="components/examples/node-list.tsx">
          <Suspense fallback={<PageSkeleton actions />}>
            <NodeList
              initial={FIRST}
              initialKey={pollKey({ ...NODE_PARAMS }, null)}
              initialAt={FIRST_AT}
              initialError={null}
            />
          </Suspense>
        </Example>
        <NextLink href="/demo/nodes" label="Open it in the demo panel" />
      </DocSection>

      <DocSection
        id="anatomy"
        title="Anatomy, top to bottom"
        description="Every list page has these parts in this order. Leave one out only when it has nothing to do."
      >
        <StateList
          items={[
            {
              state: "PageHeader",
              what: (
                <>
                  Title, one line of context, <code>Freshness</code>, and the
                  one primary action (“Enrol node”).
                </>
              ),
            },
            {
              state: "FilterBar",
              what: (
                <>
                  State chips with facet counts always visible; search, selects
                  and toggles in one row from md, a “Filters (n)” sheet below
                  it. Clear filters ends the row.
                </>
              ),
            },
            {
              state: "Table toolbar",
              what: (
                <>
                  The count line (“12 nodes match”) on the left, the Columns
                  menu on the right.
                </>
              ),
            },
            {
              state: "ListTable",
              what: (
                <>
                  Whole-row links, server sort (<code>-sessions</code>), a
                  checkbox column when there are bulk actions, a phone rendering
                  (<code>mobileRow</code>).
                </>
              ),
            },
            {
              state: "Pager",
              what: (
                <>
                  “26–50 of 135”, Newer / Older. Cursors, so a page never shifts
                  under you.
                </>
              ),
            },
            {
              state: "BulkBar",
              what: (
                <>
                  Sticky at the bottom while rows are selected: the count,
                  outline actions, destructive last, Clear.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="server"
        title="The page file"
        description={
          <>
            The Server Component parses <code>searchParams</code> with the same
            helpers the view uses (<code>lib/demo-filters.ts</code>), fetches
            page one, and hands it over as <code>initial</code> with the key it
            was fetched for. A filter change then waits for its own answer and
            keeps the last page on screen, marked busy.
          </>
        }
      >
        <Source file="app/demo/(panel)/nodes/page.tsx" />
        <Source file="lib/demo-filters.ts" />
      </DocSection>

      <DocSection
        id="view"
        title="The view file"
        description={
          <>
            The whole client view behind the screen above,{" "}
            <code>components/examples/node-list.tsx</code>: columns, the poll,
            the filter bar, the error above the last good page, the table with
            its states and pager, and the bulk actions.
          </>
        }
      >
        <Source file="components/examples/node-list.tsx" />
      </DocSection>

      <DocSection
        id="example"
        title="Start a panel from it"
        description={
          <>
            <code>bin/new-panel … --example list</code> copies a smaller,
            neutral version of this page into a new panel as its own files: a
            server page and a client view under <code>app/(panel)/items/</code>,
            the typed API and the URL’s filters in <code>lib/items-api.ts</code>
            , sixty stub rows, and a stub backend that a production build turns
            off. Rename <code>items</code> to your entity and point{" "}
            <code>BACKEND_URL</code> at the real backend.
          </>
        }
      >
        <Source file="templates/examples/list/app/(panel)/items/page.tsx" />
        <Source file="templates/examples/list/app/(panel)/items/item-list.tsx" />
        <Source file="templates/examples/list/lib/items-api.ts" />
      </DocSection>

      <DocSection
        id="filters"
        title="Filters in the URL"
        description={
          <>
            <code>useSearchState</code> writes with <code>replaceState</code>:
            no history entry per keystroke, no scroll jump, defaults left out of
            the URL. The pager’s reset key is the filters and the sort; the
            selection’s reset key is the filters alone, so a bulk action never
            reaches rows you can no longer see. The bar on its own:
          </>
        }
      >
        <Example file="components/examples/filter-bar.tsx">
          <FilterBarExample />
        </Example>
        <Code
          code={`const [params, setParams] = useSearchState({ ...NODE_PARAMS })
const pager = useCursorPager(\`\${filtersKey(params)}|\${params.sort}\`)
const live = useLive((signal) => demoApi.nodes(toNodesQuery(params, pager.cursor), { signal }),
  { every: 30_000, key: pollKey(params, pager.cursor), initial, initialKey })
const selection = useRowSelection({ resetKey: filtersKey(params) })`}
        />
      </DocSection>

      <DocSection
        id="bulk"
        title="Bulk actions"
        description={
          <>
            The backend answers a bulk call with what it did and what it skipped
            (<code>{"{ done, failed }"}</code>). The page toasts both, keeps the
            failures selected so a retry is one click, and reloads. Delete
            confirms by listing the names; past ten rows the reader types
            “delete 12 nodes”. In the demo, draining a down node is refused.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: "Filters live in the URL.",
              why: "Back, reload and a shared link restore the exact view. Local state can’t.",
            },
            {
              rule: "Chips show facet counts; a zero chip stays.",
              why: "The filter doubles as a summary. Counting with every other filter applied tells the reader what a click will give.",
            },
            {
              rule: "Never blank the table on refresh.",
              why: "useLive keeps the rows and marks the table busy; Freshness spins. A skeleton is for the first load only.",
            },
            {
              rule: "An error sits above the last good data.",
              why: "ErrorState with Retry, and the table keeps the previous answer, saying so.",
            },
            {
              rule: "A filter change clears the selection.",
              why: "So “Delete 3 nodes” never includes rows the reader filtered away.",
            },
            {
              rule: "One primary action in the header.",
              why: "Row actions belong on the detail page or in the bulk bar, not as buttons in every row.",
            },
          ]}
        />
        <DesignRef section="Components › Tables, Components › Filters" />
      </DocSection>
    </DocPage>
  )
}
