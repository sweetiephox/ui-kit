import { OverflowList } from "@/components/kit/overflow-list"
import { Tag } from "@/components/kit/tag"

const LABELS = [
  "billing",
  "europe",
  "priority",
  "beta",
  "sso",
  "audit-log",
  "legacy-api",
  "export",
  "webhooks",
  "custom-domain",
  "annual",
  "support-plus",
  "gdpr",
  "on-call",
  "self-hosted",
  "partner",
  "reseller",
  "trial-extended",
  "ipv6",
  "wireguard",
  "dedicated-ip",
  "status-page",
  "quarterly-review",
  "migration",
]

/**
 * 24 labels in a field-wide box (max-w-sm): two lines of tags, then
 * "+N more" with all of them in a popover (searchable past 20).
 */
export function OverflowListExample() {
  return (
    <div className="max-w-sm">
      <OverflowList noun="labels" texts={LABELS} itemHeight={20}>
        {LABELS.map((label) => (
          <Tag key={label}>{label}</Tag>
        ))}
      </OverflowList>
    </div>
  )
}
