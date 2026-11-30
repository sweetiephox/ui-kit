import { ArrowRightIcon } from "lucide-react"

import { BarList } from "@/components/kit/bar-list"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowLink } from "@/components/kit/row-link"
import { Stat, StatGrid } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { TimeSeries } from "@/components/kit/time-series"
import { HandshakeChart } from "@/components/examples/handshake-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { Overview } from "@/lib/demo-api"
import { DEMO_NOW, NODE_STATUS } from "@/lib/demo-data"
import {
  ago,
  compact,
  num,
  percent,
  plural,
  until,
  withUnit,
} from "@/lib/format"

/** Both charts share one plot height, so their cards line up. */
const CHART_HEIGHT = 180

/**
 * The dashboard (patterns/dashboard), a Server Component fed by one
 * `/overview` answer: a stat strip whose cells open the filtered list, what
 * needs attention, then the charts. `freshness` is the page's client
 * leaf (a Freshness tied to router.refresh()).
 */
export function OverviewDashboard({
  data,
  freshness,
}: {
  data: Overview
  freshness?: React.ReactNode
}) {
  const down = data.states.down ?? 0
  const degraded = data.states.degraded ?? 0
  const peak = Math.max(...data.handshake.map((p) => p.value))
  const maxRegion = Math.max(...data.regions.map((r) => r.sessions))
  // The list is capped (worst first); the total is the filter's count, the
  // same number as the sidebar badge, and "All" opens exactly that list.
  const shown = data.attention.length
  const attentionTotal = data.attentionTotal
  const seriesPeak = (key: "eu" | "us") =>
    num(Math.max(...data.throughput.map((p) => p[key])))

  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader
        title="Fleet overview"
        description="Every node in five regions. Figures are live; times are UTC."
        actions={freshness}
      />

      <StatGrid>
        <Stat
          label="Nodes serving"
          value={num(data.states.serving ?? 0)}
          hint={`of ${num(data.total)} enrolled`}
          href="/demo/nodes?state=serving"
          hrefLabel="Open serving nodes"
        />
        <Stat
          label="Sessions"
          value={
            <span title={num(data.sessions)}>{compact(data.sessions)}</span>
          }
          hint={`${percent(data.sessions / data.capacity, 0)} of capacity`}
        />
        <Stat
          label="Down or degraded"
          value={num(down + degraded)}
          hint={`${num(down)} down, ${num(degraded)} degraded`}
          href="/demo/nodes?state=down,degraded"
          hrefLabel="Open down and degraded nodes"
        />
        <Stat
          label="Certificates expiring"
          value={num(data.expiringCerts)}
          hint={`in the next ${plural(data.certWarnDays, "day")}`}
          href="/demo/nodes?expiring=1"
          hrefLabel={`Open nodes whose certificate expires in ${plural(data.certWarnDays, "day")}`}
        />
      </StatGrid>

      <Section
        id="attention"
        title="Needs attention"
        description={
          <>
            Down or degraded nodes, and certificates that lapse within a week,
            worst first. Each opens its node.
            {attentionTotal > shown ? (
              <span className="tabular-nums">
                {` Showing ${num(shown)} of ${num(attentionTotal)}.`}
              </span>
            ) : null}
          </>
        }
        actions={
          attentionTotal ? (
            <LinkButton
              href="/demo/nodes?attention=1"
              aria-label={`All ${num(attentionTotal)} nodes that need attention`}
            >
              {`All ${num(attentionTotal)}`}
              <ArrowRightIcon data-icon="inline-end" aria-hidden />
            </LinkButton>
          ) : null
        }
      >
        {data.attention.length ? (
          <ul className="surface-divided md:grid-cols-2">
            {data.attention.map((node) => (
              <li key={node.name} className="row-host grid gap-1.5 bg-card p-4">
                <RowLink
                  href={`/demo/nodes/${encodeURIComponent(node.name)}`}
                  label={`Open ${node.name}`}
                />
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium">
                    {node.name}
                  </span>
                  <StatusBadge look={statusOf(NODE_STATUS, node.state)} />
                </span>
                <span className="text-xs text-muted-foreground">
                  {node.state === "down"
                    ? `Last answer ${ago(node.lastSeenAt, DEMO_NOW)}`
                    : node.state === "degraded"
                      ? `Slow handshakes · ${num(node.sessions)} sessions`
                      : Date.parse(node.certExpiresAt) <= DEMO_NOW
                        ? "Certificate expired"
                        : `Certificate expires ${until(node.certExpiresAt, DEMO_NOW)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="surface p-4 text-sm text-muted-foreground">
            Nothing needs attention: every node is serving and no certificate
            lapses this week.
          </p>
        )}
      </Section>

      {/* Two charts of one height side by side, then the two breakdowns:
          widgets of similar weight share a row (DESIGN.md §5 Side by side). */}
      <CardGrid min="24rem" cols={2}>
        <Card>
          <CardHeader>
            <CardTitle>Handshake p95</CardTitle>
            <CardDescription>
              Last 24 hours, fleet-wide. Peak {withUnit(peak, "ms")}; warn above
              150, critical above 250.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HandshakeChart
              points={data.handshake}
              now={DEMO_NOW}
              height={CHART_HEIGHT}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sessions per hour</CardTitle>
            <CardDescription>
              Last 48 hours. EU peaks at {seriesPeak("eu")}, US at{" "}
              {seriesPeak("us")}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TimeSeries
              data={data.throughput}
              height={CHART_HEIGHT}
              summary={`Client sessions per hour over the last 48 hours. EU peaks at ${seriesPeak("eu")}, US at ${seriesPeak("us")}.`}
              series={[
                { key: "eu", label: "EU", color: "var(--chart-value)" },
                { key: "us", label: "US", color: "var(--chart-2)" },
              ]}
            />
          </CardContent>
        </Card>
      </CardGrid>

      <CardGrid min="20rem" cols={2}>
        <Card>
          <CardHeader>
            <CardTitle id="versions">Agent versions</CardTitle>
            <CardDescription>
              {plural(data.versions.length, "version")} in the fleet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList
              labelledBy="versions"
              bars={data.versions.map((v) => ({
                key: v.version,
                label: v.version,
                share: v.nodes / data.total,
                value: plural(v.nodes, "node"),
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle id="sessions-by-region">Sessions by region</CardTitle>
            <CardDescription>
              Right now, against each region’s capacity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList
              labelledBy="sessions-by-region"
              bars={data.regions.map((region) => ({
                key: region.id,
                label: region.label,
                share: region.sessions / maxRegion,
                value: `${compact(region.sessions)} · ${percent(region.sessions / region.capacity, 0)}`,
              }))}
            />
          </CardContent>
        </Card>
      </CardGrid>
    </div>
  )
}
