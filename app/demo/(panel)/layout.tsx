import type { Metadata } from "next"
import { cookies } from "next/headers"
import {
  LayoutDashboardIcon,
  ListChecksIcon,
  ServerIcon,
  SettingsIcon,
} from "lucide-react"

import { TopologyStar3Icon } from "@/components/icons/topology-star-3-icon"
import { AppShell, type NavGroup } from "@/components/kit/app-shell"
import { OperatorBadge } from "@/components/kit/operator"
import { PanelProvider } from "@/components/kit/panel-context"
import { DEMO_NOW, NODES, needsAttention } from "@/lib/demo-data"
import { getOperator } from "@/lib/operator"

import { NodeSearch } from "./node-search"
import {
  AttentionCount,
  AttentionLabel,
} from "@/components/examples/attention-badge"
import { DemoBell } from "@/components/examples/demo-bell"

export const metadata: Metadata = {
  title: { default: "edgeboard demo", template: "%s · edgeboard demo" },
}

// A count that needs action, not a total (DESIGN.md › Shell).
const attention = NODES.filter(needsAttention).length

const NAV: NavGroup[] = [
  {
    label: "Fleet",
    items: [
      {
        href: "/demo",
        label: "Overview",
        icon: <LayoutDashboardIcon aria-hidden />,
      },
      {
        href: "/demo/nodes",
        label: "Nodes",
        icon: <ServerIcon aria-hidden />,
        // Live: polled every 30s; the server count until the first answer.
        badge: <AttentionCount initial={attention} />,
        badgeLabel: <AttentionLabel initial={attention} />,
      },
      {
        href: "/demo/jobs",
        label: "Jobs",
        icon: <ListChecksIcon aria-hidden />,
      },
    ],
  },
  {
    label: "Panel",
    items: [
      {
        href: "/demo/settings",
        label: "Settings",
        icon: <SettingsIcon aria-hidden />,
      },
    ],
  },
]

/**
 * The demo panel's shell: a fictional edge-fleet console built only from
 * the kit. The sidebar cookie restores its state; the operator comes from
 * the mTLS proxy's header (kit.config.ts operatorHeader).
 */
export default async function DemoPanelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [jar, operator] = await Promise.all([cookies(), getOperator()])
  const sidebar = jar.get("sidebar_state")?.value

  return (
    <PanelProvider now={new Date(DEMO_NOW).toISOString()}>
      <AppShell
        defaultOpen={sidebar !== "false"}
        product="edgeboard"
        icon={TopologyStar3Icon}
        home="/demo"
        nav={NAV}
        crumbs={{ new: "Enrol node", edit: "Edit" }}
        commandPalette
        // Fleet events from GET /notifications, polled; each opens its node.
        actions={<DemoBell />}
        footer={
          // Behind the proxy this is the certificate's owner. Locally there
          // is no header, so the demo shows a stand-in.
          <OperatorBadge
            name={operator ?? "demo-operator"}
            detail="via client certificate"
          />
        }
      >
        {/* ⌘K finds nodes by name from every page. */}
        <NodeSearch />
        {children}
      </AppShell>
    </PanelProvider>
  )
}
