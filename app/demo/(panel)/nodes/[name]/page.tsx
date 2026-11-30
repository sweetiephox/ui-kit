import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { NodeDetail } from "@/components/examples/node-detail"
import { getNode } from "@/lib/demo-server-api"

type Props = { params: Promise<{ name: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const node = await getNode(decodeURIComponent((await params).name))
  // "Back to Node ams-edge-01" reads the part before " · ".
  return { title: node ? `Node ${node.name}` : "Not found" }
}

/** Rendered fresh per request; a backend 404 is this route's not-found.tsx. */
export default async function DemoNodePage({ params }: Props) {
  const node = await getNode(decodeURIComponent((await params).name))
  if (!node) notFound()
  return <NodeDetail node={node} />
}
