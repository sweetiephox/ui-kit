import type { Metadata } from "next"

import { NodeForm } from "@/components/examples/node-form"
import { PageHeader } from "@/components/kit/page-header"

export const metadata: Metadata = { title: "Enrol node" }

export default function DemoNewNodePage() {
  return (
    <>
      <PageHeader
        back={{ href: "/demo/nodes", label: "Nodes" }}
        title="Enrol node"
        description="The agent picks up its config within a minute. Probes start on the next cycle."
      />
      <NodeForm />
    </>
  )
}
