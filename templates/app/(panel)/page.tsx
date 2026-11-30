import { LayoutDashboardIcon } from "lucide-react"

import { PageHeader } from "@/components/kit/page-header"
import { EmptyState } from "@/components/kit/states"

export const metadata = { title: "Overview" }

/** The first screen. Replace it with the panel's overview (DESIGN.md › 7). */
export default function OverviewPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Overview"
        description="What this panel watches, at a glance."
      />
      <EmptyState
        icon={LayoutDashboardIcon}
        title="Nothing here yet"
        description="The first section of this panel goes here."
      />
    </div>
  )
}
