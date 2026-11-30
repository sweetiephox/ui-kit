import type { Metadata } from "next"

import { JobsScreen } from "@/components/examples/jobs-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata: Metadata = { title: "Jobs" }

/** The history and the job running now: the screen resumes following it. */
export default async function DemoJobsPage() {
  const { items, running } = await serverDemoApi.jobs()
  return <JobsScreen history={items} running={running} />
}
