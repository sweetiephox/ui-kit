import { Tag } from "@/components/kit/tag"
import { Badge } from "@/components/ui/badge"

export function TagExample() {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tag>team plan</Tag>
        <Tag mono>v2.4.1</Tag>
        {/* Dashed: not the normal case (off, expired, removed). */}
        <Tag variant="dashed">expired</Tag>
        <Tag size="regular">regular size</Tag>
      </div>
      {/* Plain Badge: a fixed category or a code, never a state (that is a
          StatusBadge) and never amber (the accent is not a badge colour). */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">edge</Badge>
        <Badge variant="secondary">EU</Badge>
      </div>
    </div>
  )
}
