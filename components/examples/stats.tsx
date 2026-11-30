import { Delta } from "@/components/kit/delta"
import { Stat, StatGrid } from "@/components/kit/stat"
import { Time } from "@/components/kit/time"
import { compact, num, percent, withUnit } from "@/lib/format"

export function StatsExample() {
  return (
    <StatGrid>
      <Stat label="Nodes enrolled" value={num(135)} hint="3 in maintenance" />
      <Stat
        label="Sessions now"
        value={<span title={num(84_903)}>{compact(84_903)}</span>}
        hint={<Delta value={84_903} baseline={79_400} />}
      />
      <Stat label="Probes passed" value={percent(0.962)} hint="last 24h" />
      <Stat
        label="Median handshake"
        value={withUnit(86, "ms")}
        hint={<Delta value={86} baseline={null} />}
      />
      {/* a date fills a narrow cell: it wraps rather than run into the edge */}
      <Stat
        label="Issuing CA until"
        value={<Time iso="2031-11-21T09:30:00Z" mode="day" />}
        hint="edgeboard issuing CA 2026"
      />
    </StatGrid>
  )
}
