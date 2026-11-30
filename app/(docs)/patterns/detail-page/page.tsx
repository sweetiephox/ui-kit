import type { Metadata } from "next"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { CardGridExample, MainAsideExample } from "@/components/examples/layout"
import { NodeDetail } from "@/components/examples/node-detail"
import { NodeHistory } from "@/components/examples/node-history"
import { NODES } from "@/lib/demo-data"

export const metadata: Metadata = { title: "Detail page" }

const NODE = NODES.find((node) => node.state === "degraded") ?? NODES[0]

export default function DetailPagePattern() {
  return (
    <DocPage
      title="Detail page"
      lead="One record: where it came from, what state it is in, what can be done to it, and what happened to it. A Server Component page with one client leaf for the actions."
    >
      <DocSection
        id="screen"
        title="The screen"
        description={
          <>
            The demo’s node page with{" "}
            <code className="font-mono">{NODE.name}</code>. Back retraces the
            journey (the list with its filters), falling back to “All nodes”.
            The facts strip holds the figures a reader came for; sections on the
            left, the record’s properties in a sticky aside on the right.
          </>
        }
      >
        <Example file="components/examples/node-detail.tsx">
          <NodeDetail node={NODE} />
        </Example>
        <NextLink
          href={`/demo/nodes/${NODE.name}`}
          label="Open it in the demo panel"
        />
      </DocSection>

      <DocSection
        id="route"
        title="The route"
        description={
          <>
            <code>getNode</code> is wrapped in <code>cache()</code>, so{" "}
            <code>generateMetadata</code> and the page share one request. A
            backend 404 becomes <code>notFound()</code> and the route’s own{" "}
            <code>not-found.tsx</code>. The title “Node ams-edge-01” is what the
            next page’s Back button reads.
          </>
        }
      >
        <Source file="app/demo/(panel)/nodes/[name]/page.tsx" />
        <Source file="lib/demo-server-api.ts" />
      </DocSection>

      <DocSection
        id="actions"
        title="Actions, the client leaf"
        description={
          <>
            One primary (Drain or Resume, whichever applies), Edit as a link,
            Delete behind the ⋯ menu and a type-to-confirm. A 409 from the
            server stays in the dialog. The same verbs are registered as ⌘K
            commands while the page is open.
          </>
        }
      >
        <Source file="components/examples/node-actions.tsx" />
      </DocSection>

      <DocSection
        id="history"
        title="History"
        description="Newest first, capped at four with “Show all”. A client leaf, because CappedList takes render functions."
      >
        <Example file="components/examples/node-history.tsx">
          <NodeHistory events={NODE.events} />
        </Example>
      </DocSection>

      <DocSection
        id="layout"
        title="MainAside and CardGrid"
        description={
          <>
            <code>MainAside</code>: a main column and an aside that sticks from
            lg (<code>sticky={"{false}"}</code> for an aside taller than the
            window). <code>CardGrid</code>: cards side by side that share a
            row’s height and reflow by width.
          </>
        }
      >
        <Example file="components/examples/layout.tsx">
          <div className="grid gap-6">
            <MainAsideExample />
            <CardGridExample />
          </div>
        </Example>
        <Rules
          items={[
            {
              rule: "The title is the identifier, in mono, with a copy button.",
              why: "It is what people paste into a terminal or a ticket.",
            },
            {
              rule: "Badges by the title: state first, then kind.",
              why: "The state is the first thing read; the rest is context.",
            },
            {
              rule: "Facts, not stat cards.",
              why: "One hairline strip of label → value, wrapping on phones. No card per figure.",
            },
            {
              rule: "Edit is its own page.",
              why: "/nodes/<name>/edit, with a FormBar and the leave guard. Never a modal over the record.",
            },
            {
              rule: "Server first, client leaves.",
              why: "Only the actions and render-function lists are client code; the page ships almost no JavaScript.",
            },
          ]}
        />
        <DesignRef section="Spacing and layout › Side by side, Components › Shell and navigation" />
      </DocSection>
    </DocPage>
  )
}
