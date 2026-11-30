import { StatusBadge, StatusDot } from "@/components/kit/status-badge"
import { NODE_STATUS } from "@/lib/demo-data"

/** NODE_STATUS is declared once with defineStatuses (lib/demo-data.ts). */
export function StatusBadgesExample() {
  const looks = Object.values(NODE_STATUS)
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        {looks.map((look) => (
          <StatusBadge key={look.label} look={look} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {looks.map((look) => (
          <StatusDot key={look.label} look={look} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        Counts in a summary:
        <StatusBadge look={NODE_STATUS.down} title="3 nodes down">
          3
        </StatusBadge>
        <StatusBadge look={NODE_STATUS.degraded} title="7 nodes degraded">
          7
        </StatusBadge>
        <StatusBadge look={NODE_STATUS.serving} title="118 nodes serving">
          118
        </StatusBadge>
      </div>
    </div>
  )
}
