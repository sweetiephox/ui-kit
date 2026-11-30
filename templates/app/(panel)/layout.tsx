import { cookies } from "next/headers"
import { LayoutDashboardIcon } from "lucide-react"

import { AppShell, type NavGroup } from "@/components/kit/app-shell"
import { OperatorBadge } from "@/components/kit/operator"
import { PanelProvider } from "@/components/kit/panel-context"
import { kitConfig } from "@/kit.config"
import { getOperator } from "@/lib/operator"

/**
 * The panel's sections, in sidebar order. A sidebar item is a section, never
 * an action or a sub-page: /things/new and /things/[id] live under /things.
 */
const NAV: NavGroup[] = [
  {
    label: "Panel",
    items: [
      { href: "/", label: "Overview", icon: <LayoutDashboardIcon aria-hidden /> },
    ],
  },
]

/**
 * The panel's shell (DESIGN.md › 5 Spacing and layout). The sidebar cookie
 * restores its state; the operator is the identity the mTLS proxy verified
 * (kit.config.ts operatorHeader), absent when running locally.
 */
export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [jar, operator] = await Promise.all([cookies(), getOperator()])

  return (
    <PanelProvider>
      <AppShell
        defaultOpen={jar.get("sidebar_state")?.value !== "false"}
        product={kitConfig.productName}
        icon={kitConfig.icon}
        nav={NAV}
        footer={
          operator ? (
            <OperatorBadge name={operator} detail="via client certificate" />
          ) : null
        }
      >
        {children}
      </AppShell>
    </PanelProvider>
  )
}
