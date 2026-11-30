import { BarLegend, BarStrip, type Bar } from "@/components/kit/bar-strip"
import { PROBE_STATUS, nodeByName } from "@/lib/demo-data"
import { fullStamp, hhmm, withUnit } from "@/lib/format"

/** One bar per probe, oldest left; height is the handshake latency. */
export function BarStripExample() {
  const node = nodeByName("ams-edge-02")!
  const bars: Bar[] = node.probes.map((probe) => ({
    key: String(probe.id),
    value: probe.latencyMs,
    tone: PROBE_STATUS[probe.state].tone,
    label: `${fullStamp(probe.at, "minute")} · ${probe.latencyMs === null ? "no answer" : withUnit(probe.latencyMs, "ms")} · ${probe.state}`,
  }))
  return (
    <div className="grid gap-3">
      <BarStrip
        title="Handshake latency per probe"
        noun="probes"
        format={(n) => withUnit(n, "ms")}
        bars={bars}
        start={hhmm(node.probes[0].at)}
        end={hhmm(node.probes.at(-1)!.at)}
      />
      <BarLegend
        items={[
          { tone: "ok", label: "passed" },
          { tone: "warn", label: "slow" },
          { tone: "danger", label: "failed" },
        ]}
      />
    </div>
  )
}
