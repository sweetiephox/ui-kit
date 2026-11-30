import { BoxIcon, FolderIcon, LayoutDashboardIcon } from "lucide-react"

import { AppShell } from "@/components/kit/app-shell"
import { PanelBreadcrumb } from "@/components/kit/crumbs"
import { PanelProvider } from "@/components/kit/panel-context"
import type { NavGroup } from "@/components/kit/shell-nav"

const nav: NavGroup[] = [
  {
    label: "",
    items: [
      { href: "/", label: "Overview", icon: <LayoutDashboardIcon /> },
      { href: "/projects", label: "Projects", icon: <FolderIcon /> },
    ],
  },
]

/**
 * A panel's (panel)/layout.tsx: the server's `now` for Time and RelativeTime,
 * page-named crumbs. The sidebar folds to its rail on tablets by default
 * (`autoCollapse`, on for the icon rail).
 */
export function PanelLayout({
  now,
  children,
}: {
  /** The backend's clock, e.g. from GET /api/system, read by the server layout. */
  now: string | null
  children: React.ReactNode
}) {
  return (
    <PanelProvider now={now}>
      <AppShell
        product="acme"
        icon={BoxIcon}
        nav={nav}
        breadcrumb={<PanelBreadcrumb groups={nav} home="/" />}
      >
        {children}
      </AppShell>
    </PanelProvider>
  )
}
