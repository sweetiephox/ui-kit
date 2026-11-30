import { BarLegend, BarStrip, type Bar } from "@/components/kit/bar-strip"
import { CopyButton } from "@/components/kit/copy-button"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { MainAside } from "@/components/kit/layout"
import { Meter } from "@/components/kit/meter"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { NodeActions } from "@/components/examples/node-actions"
import { NodeHistory } from "@/components/examples/node-history"
import { PageFreshness } from "@/components/examples/page-freshness"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DEMO_NOW,
  NODE_STATUS,
  PROBE_STATUS,
  REGIONS,
  type FleetNode,
} from "@/lib/demo-data"
import { bytes, fullStamp, num, percent, until, withUnit } from "@/lib/format"

/** How often a node in transition is read again (a drain takes 20 s). */
const REFRESH_MS = 3_000

/**
 * The detail page (patterns/detail-page), a Server Component: back,
 * a mono title with its badges and actions, the facts strip, then
 * MainAside: sections on the left (probes, config, history), the
 * record's properties in a sticky aside. Only the actions (and, in
 * transition, the refresh) are client code.
 *
 * While the node is in transition (provisioning, or draining with sessions
 * left) the page re-reads itself every few seconds and shows the age (or a
 * failed refresh) of what it shows; once it settles, the refresh stops.
 */
export function NodeDetail({ node }: { node: FleetNode }) {
  const region = REGIONS.find((r) => r.id === node.region)
  const failed = node.probes.filter((p) => p.state === "failed").length
  const bars: Bar[] = node.probes.map((probe) => ({
    key: String(probe.id),
    value: probe.latencyMs,
    tone: PROBE_STATUS[probe.state].tone,
    label: `${fullStamp(probe.at, "minute")} · ${probe.latencyMs === null ? "no answer" : withUnit(probe.latencyMs, "ms")} · ${probe.state}`,
  }))
  const transient =
    node.state === "provisioning" ||
    (node.state === "draining" && (node.sessions ?? 0) > 0)
  const certDays = Math.floor(
    (Date.parse(node.certExpiresAt) - DEMO_NOW) / 86_400_000
  )

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader
        mono
        back={{ href: "/demo/nodes", label: "Nodes" }}
        title={node.name}
        meta={
          <>
            <CopyButton value={node.name} label="node name" size="icon-xs" />
            <StatusBadge look={statusOf(NODE_STATUS, node.state)} />
            <Tag>{node.role}</Tag>
          </>
        }
        description={`${region?.label ?? node.region} · version ${node.version} · owned by ${node.team}`}
        actions={<NodeActions name={node.name} state={node.state} />}
        status={transient ? <PageFreshness every={REFRESH_MS} /> : undefined}
      />

      <Facts
        items={[
          {
            label: "Sessions",
            value: num(node.sessions),
            hint: `of ${num(node.capacity)}`,
          },
          { label: "Load", value: percent(node.load, 0) },
          {
            label: "Handshake",
            value: withUnit(node.latencyMs, "ms"),
            hint: "p50, last probe",
          },
          {
            label: "Traffic",
            value: withUnit(node.bandwidthMbps, "Mbit/s"),
          },
          {
            label: "Last seen",
            value: <Time iso={node.lastSeenAt} mode="ago" />,
          },
          {
            label: "Certificate",
            value:
              certDays < 0 ? "expired" : until(node.certExpiresAt, DEMO_NOW),
            hint:
              certDays < 14 ? (
                "renew soon"
              ) : (
                <Time iso={node.certExpiresAt} mode="day" />
              ),
          },
        ]}
      />

      <MainAside
        label="Node properties"
        aside={
          <Card>
            <CardHeader>
              <CardTitle>Properties</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5">
              <DefinitionList columns={1}>
                <Definition label="Address">
                  <span className="inline-flex items-center gap-1 font-mono text-xs">
                    {node.address}
                    <CopyButton
                      value={node.address}
                      label="address"
                      size="icon-xs"
                    />
                  </span>
                </Definition>
                <Definition label="Region">
                  {region?.label ?? node.region}
                </Definition>
                <Definition label="Team">{node.team}</Definition>
                <Definition label="Tags" span>
                  <OverflowList
                    noun="tags"
                    texts={node.tags}
                    itemHeight={20}
                    empty={
                      <span className="text-muted-foreground">No tags</span>
                    }
                  >
                    {node.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </OverflowList>
                </Definition>
                {node.note ? (
                  <Definition label="Note">{node.note}</Definition>
                ) : null}
              </DefinitionList>
              <Meter
                label="Capacity in use"
                value={node.sessions ?? 0}
                max={node.capacity}
                warnAt={0.9}
              />
            </CardContent>
          </Card>
        }
      >
        <Section
          id="probes"
          title="Probes"
          description={`Every 10 minutes for the last 6 hours. ${failed ? `${failed} failed.` : "None failed."}`}
        >
          <Card>
            <CardContent className="grid gap-3">
              <BarStrip
                title="Handshake latency per probe"
                noun="probes"
                format={(n) => withUnit(n, "ms")}
                bars={bars}
              />
              <BarLegend
                items={[
                  { tone: "ok", label: "passed" },
                  { tone: "warn", label: "slow" },
                  { tone: "danger", label: "failed" },
                  { tone: "neutral", label: "skipped" },
                ]}
              />
            </CardContent>
          </Card>
        </Section>

        <Section
          id="config"
          title="Agent config"
          description="What the node’s agent reported at its last check-in."
        >
          <Card>
            <CardContent>
              <KeyValueGrid
                values={{
                  version: node.version,
                  capacity: node.capacity,
                  wireguard: node.tags.includes("wireguard"),
                  ipv6: node.tags.includes("ipv6"),
                  egress: bytes((node.bandwidthMbps ?? 0) * 450_000_000),
                }}
                order={["version", "capacity"]}
                labels={{
                  version: "Version",
                  capacity: "Capacity",
                  wireguard: "WireGuard",
                  ipv6: "IPv6",
                  egress: "Egress today",
                }}
              />
            </CardContent>
          </Card>
        </Section>

        <Section
          id="history"
          title="History"
          description="Changes to this node, newest first."
        >
          <NodeHistory events={node.events} />
        </Section>
      </MainAside>
    </div>
  )
}
