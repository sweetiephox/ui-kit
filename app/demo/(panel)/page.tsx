import type { Metadata } from "next"

import { OverviewDashboard } from "@/components/examples/overview-dashboard"
import { PageFreshness } from "@/components/examples/page-freshness"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata: Metadata = { title: "Overview" }

/** Server-first: one request, rendered on the server; a failure is error.tsx. */
export default async function DemoOverviewPage() {
  const data = await serverDemoApi.overview()
  return <OverviewDashboard data={data} freshness={<PageFreshness />} />
}
