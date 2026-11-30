import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { NodeForm } from "@/components/examples/node-form"
import { PageHeader } from "@/components/kit/page-header"
import { getNode } from "@/lib/demo-server-api"

type Props = { params: Promise<{ name: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const node = await getNode(decodeURIComponent((await params).name))
  return { title: node ? `Edit ${node.name}` : "Not found" }
}

export default async function DemoEditNodePage({ params }: Props) {
  const node = await getNode(decodeURIComponent((await params).name))
  if (!node) notFound()
  const href = `/demo/nodes/${encodeURIComponent(node.name)}`
  return (
    <>
      <PageHeader
        mono
        back={{ href, label: node.name }}
        title={`Edit ${node.name}`}
        description="The name is fixed. A new address applies after the agent’s next check-in."
      />
      <NodeForm
        editing={node.name}
        initial={{
          name: node.name,
          region: node.region,
          role: node.role,
          address: node.address,
          capacity: node.capacity,
          team: node.team,
          tags: node.tags,
          note: node.note,
        }}
      />
    </>
  )
}
