import { SetCrumb } from "@/components/kit/crumbs"
import { PageHeader } from "@/components/kit/page-header"
import { BreadcrumbTrail } from "@/components/kit/shell-nav"

/**
 * A detail page at /projects/1042 names its id in the top bar:
 * "Projects / Billing API" instead of "Projects / 1042". The panel layout
 * mounts PanelProvider and `AppShell breadcrumb={<PanelBreadcrumb … />}`.
 */
export function ProjectPage() {
  return (
    <>
      <SetCrumb segment="1042" label="Billing API" />
      <PageHeader
        title="Billing API"
        description="Invoices, payouts and the public API."
      />
    </>
  )
}

/**
 * What the top bar then shows (PanelBreadcrumb draws this from the path):
 * the group a label, "Projects" a ghost-button link, the page a label.
 * The preview's link stays on this page.
 */
export function ProjectCrumbs() {
  return (
    <BreadcrumbTrail
      group="Workspace"
      crumbs={[
        { href: "#crumbs", label: "Projects" },
        { href: "#crumbs-1042", label: "Billing API" },
      ]}
    />
  )
}
