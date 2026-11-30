import { Definition, DefinitionList } from "@/components/kit/definition"
import { StatusBadge } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"

export function DefinitionExample() {
  return (
    <DefinitionList columns={3} className="surface p-4">
      <Definition label="State">
        <StatusBadge look={{ tone: "ok", label: "active" }} />
      </Definition>
      <Definition label="Plan" hint="Billing plan, changes at the next cycle">
        <Tag>team</Tag>
      </Definition>
      <Definition label="Owner">billing@example.com</Definition>
    </DefinitionList>
  )
}
