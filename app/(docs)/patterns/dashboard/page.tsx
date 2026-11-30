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
import { HandshakeChart } from "@/components/examples/handshake-chart"
import { NotificationsBellExample } from "@/components/examples/notifications-bell"
import { OverviewDashboard } from "@/components/examples/overview-dashboard"
import { PageFreshness } from "@/components/examples/page-freshness"
import { StatusChipExample } from "@/components/examples/status-chip"
import { overview } from "@/lib/demo-backend"
import { DEMO_NOW, HANDSHAKE_P95 } from "@/lib/demo-data"

export const metadata: Metadata = { title: "Dashboard" }

const DATA = overview()

export default function DashboardPattern() {
  return (
    <DocPage
      title="Dashboard"
      lead="The overview answers two questions in order: is anything wrong, and where. A stat strip whose cells open the filtered list, a list of what needs attention, then the charts that put it in context."
    >
      <DocSection
        id="screen"
        title="The screen"
        description={
          <>
            The demo’s overview, rendered from one <code>/overview</code>{" "}
            answer. Every stat with a link opens the node list already filtered
            (<code>?state=down</code>, <code>?expiring=1</code>). The attention
            list is the reason to open the page; the charts come after it.
          </>
        }
      >
        <Example file="components/examples/overview-dashboard.tsx">
          <OverviewDashboard data={DATA} freshness={<PageFreshness />} />
        </Example>
        <NextLink href="/demo" label="Open it in the demo panel" />
      </DocSection>

      <DocSection
        id="server"
        title="Server Component, client leaves"
        description={
          <>
            The page awaits the overview and renders it on the server. Freshness
            is a client leaf whose refresh is <code>router.refresh()</code>. The
            threshold chart is a client leaf too: its <code>format</code> is a
            function, which a Server Component can’t pass across.
          </>
        }
      >
        <Source file="app/demo/(panel)/page.tsx" />
        <Example file="components/examples/page-freshness.tsx">
          <PageFreshness />
        </Example>
        <Example file="components/examples/handshake-chart.tsx">
          <HandshakeChart points={HANDSHAKE_P95} now={DEMO_NOW} />
        </Example>
      </DocSection>

      <DocSection
        id="header-widgets"
        title="Header widgets"
        description={
          <>
            A panel-wide status (a sync, a controller link) is a{" "}
            <code>StatusChip</code> in the top bar; events that want a look are
            a <code>NotificationsBell</code>. Both sit in{" "}
            <code>AppShell actions</code>, before the theme toggle.
          </>
        }
      >
        <Example file="components/examples/status-chip.tsx">
          <StatusChipExample />
        </Example>
        <Example file="components/examples/notifications-bell.tsx">
          <NotificationsBellExample />
        </Example>
        <Rules
          items={[
            {
              rule: "Attention first, figures second, charts last.",
              why: "The page exists to send the reader somewhere. Lead with where.",
            },
            {
              rule: "A row of equal stats, no hero number.",
              why: "Four figures read at a glance beat one giant one; each says what it counts in its hint.",
            },
            {
              rule: "A stat that has a list opens it.",
              why: "The whole cell is the link (Stat href), straight to the filtered list.",
            },
            {
              rule: "Print the scale and the limits.",
              why: "“Peak 214 ms; warn above 150”, in the description, not only in a tooltip.",
            },
            {
              rule: "Nothing wrong is a sentence, not an empty card.",
              why: "“Nothing needs attention: every node is serving.” A green zero claims more than it knows.",
            },
            {
              rule: "Long-range trends belong in a metrics tool.",
              why: "A panel shows what is needed to act today; link out for the rest.",
            },
          ]}
        />
        <DesignRef section="Tokens, Components › Charts" />
      </DocSection>
    </DocPage>
  )
}
