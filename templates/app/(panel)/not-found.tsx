import { SearchXIcon } from "lucide-react"

import { LinkButton } from "@/components/kit/link-button"
import { EmptyState } from "@/components/kit/states"

/** An address inside the panel that matches nothing (DESIGN.md › 14 States). */
export default function PanelNotFound() {
  return (
    <EmptyState
      icon={SearchXIcon}
      titleAs="h1"
      title="Nothing at this address"
      description="The page may have moved, or the link has a typo."
      action={<LinkButton href="/">Overview</LinkButton>}
    />
  )
}
