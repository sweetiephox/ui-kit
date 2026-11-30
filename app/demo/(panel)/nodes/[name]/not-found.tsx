import { ServerOffIcon } from "lucide-react"

import { LinkButton } from "@/components/kit/link-button"
import { EmptyState } from "@/components/kit/states"

export default function NodeNotFound() {
  return (
    <EmptyState
      icon={ServerOffIcon}
      titleAs="h1"
      title="No node by that name"
      description="It may have been deleted, or the link has a typo. Names are matched exactly."
      action={<LinkButton href="/demo/nodes">All nodes</LinkButton>}
    />
  )
}
