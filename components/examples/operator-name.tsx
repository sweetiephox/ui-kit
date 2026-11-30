import { OperatorBadge } from "@/components/kit/operator"
import { OperatorName } from "@/components/kit/operator-name"
import { Time } from "@/components/kit/time"

/** The operator from the proxy's header: the sidebar footer, and a history line. */
export function OperatorNameExample() {
  return (
    <div className="grid gap-4">
      <div className="w-64 rounded-lg border bg-sidebar p-2">
        <OperatorBadge name="dana.novak" detail="via client certificate" />
      </div>
      <p className="text-sm text-muted-foreground">
        saved <Time iso="2026-11-18T09:05:00Z" />
        <OperatorName name="dana.novak" />
      </p>
    </div>
  )
}
