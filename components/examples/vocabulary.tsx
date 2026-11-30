import { CircleSlashIcon } from "lucide-react"

import {
  defineStatuses,
  StatusBadge,
  UNKNOWN_STATUS,
} from "@/components/kit/status-badge"

// Two vocabularies from two panels (proxy pools, alert checks), on the same five tones.
const POOL = defineStatuses({
  serving: { tone: "ok", label: "serving" },
  refreshing: { tone: "info", label: "refreshing", busy: true },
  stale: { tone: "warn", label: "stale" },
  failing: { tone: "danger", label: "failing" },
  empty: { tone: "neutral", label: "empty" },
})

const CHECK = defineStatuses({
  passing: { tone: "ok", label: "passing" },
  firing: { tone: "danger", label: "firing" },
  unknown: { tone: "neutral", label: "not yet observed" },
  skipped: { tone: "neutral", label: "skipped", icon: CircleSlashIcon },
})

/** Whatever the backend sends, the badge never breaks. */
function poolLook(state: string) {
  return state in POOL ? POOL[state as keyof typeof POOL] : UNKNOWN_STATUS
}

export function VocabularyExample() {
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <div className="grid content-start gap-2">
        <span className="text-xs text-muted-foreground">Proxy pools</span>
        <div className="flex flex-wrap gap-2">
          {[
            "serving",
            "refreshing",
            "stale",
            "failing",
            "empty",
            "exploded",
          ].map((state) => (
            <StatusBadge key={state} look={poolLook(state)} />
          ))}
        </div>
      </div>
      <div className="grid content-start gap-2">
        <span className="text-xs text-muted-foreground">Alert checks</span>
        <div className="flex flex-wrap gap-2">
          {Object.values(CHECK).map((look) => (
            <StatusBadge key={look.label} look={look} />
          ))}
        </div>
      </div>
    </div>
  )
}
