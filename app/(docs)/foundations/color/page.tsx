import type { Metadata } from "next"

import { DocPage, DocSection, Rules } from "@/components/docs/doc"
import { StatusBadge, type Tone } from "@/components/kit/status-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { readTokens, type Token } from "@/lib/tokens"

export const metadata: Metadata = { title: "Color" }

const GROUPS: {
  id: string
  title: string
  description: string
  names: string[]
}[] = [
  {
    id: "surfaces",
    title: "Surfaces and text",
    description:
      "Neutral greys with no tint. Cards sit on the background with a 1px ring (ring-foreground/10), not a shadow.",
    names: [
      "background",
      "foreground",
      "card",
      "muted",
      "muted-foreground",
      "border",
      "input",
      "ring",
    ],
  },
  {
    id: "brand",
    title: "Brand",
    description:
      "Amber is the one accent. It marks the primary action, the selected state and the product mark. It never carries meaning: amber does not mean “warning”.",
    names: [
      "primary",
      "primary-foreground",
      "secondary",
      "secondary-foreground",
      "accent",
      "sidebar-primary",
    ],
  },
  {
    id: "tones",
    title: "Status tones",
    description:
      "Added on top of the preset. Each tone has a solid (dots, bars, meters), an -fg for text on the tinted -bg, and the -bg itself. Danger reuses the preset’s destructive.",
    names: [
      "ok",
      "ok-fg",
      "ok-bg",
      "warn",
      "warn-fg",
      "warn-bg",
      "info",
      "info-fg",
      "info-bg",
      "destructive",
      "danger-fg",
      "danger-bg",
    ],
  },
  {
    id: "chart",
    title: "Chart scale",
    description:
      "The preset’s chart scale is greys on purpose. A chart highlights the series that matters in primary and shows the rest in grey. With more than three series, use a table.",
    names: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"],
  },
]

function Swatch({
  value,
  label,
  className = "h-6",
}: {
  value: string
  label: string
  className?: string
}) {
  return (
    <span
      className={`block w-full rounded-md ring-1 ring-foreground/10 ring-inset ${className}`}
      // The token’s literal value, read from the CSS files at render time.
      style={{ background: value }}
      aria-label={`${label}: ${value}`}
      role="img"
    />
  )
}

/** One token: a regular 44px table row (the swatch is the 24px line). */
function TokenRow({ token }: { token: Token }) {
  return (
    <TableRow>
      <TableCell className="truncate">
        <code className="font-mono text-xs">--{token.name}</code>
      </TableCell>
      <TableCell className="hidden truncate sm:table-cell">
        <code className="font-mono text-xs text-muted-foreground">
          {token.light === token.dark
            ? token.light
            : `${token.light} / ${token.dark}`}
        </code>
      </TableCell>
      <TableCell>
        <Swatch value={token.light} label={`${token.name} light`} />
      </TableCell>
      <TableCell>
        {/* The dark swatch on the dark page colour, in either theme; 24px
            in all, like the light one. */}
        <div className="rounded-md bg-[oklch(0.145_0_0)] p-0.5">
          <Swatch
            value={token.dark}
            label={`${token.name} dark`}
            className="h-5 rounded-sm"
          />
        </div>
      </TableCell>
    </TableRow>
  )
}

const TONES: { tone: Tone; label: string; use: string }[] = [
  {
    tone: "ok",
    label: "complete",
    use: "Finished as expected, healthy, passing",
  },
  {
    tone: "info",
    label: "running",
    use: "In progress, scheduled, informational",
  },
  {
    tone: "warn",
    label: "degraded",
    use: "Working but needs a look: stale, missed, near a limit",
  },
  {
    tone: "danger",
    label: "failed",
    use: "Broken now: failed, firing, zombie, unreachable",
  },
  {
    tone: "neutral",
    label: "paused",
    use: "No verdict: paused, pending, disabled, unknown",
  },
]

export default async function ColorPage() {
  const tokens = await readTokens()

  return (
    <DocPage
      title="Color"
      lead={
        <p>
          Preset <code className="font-mono text-sm">b5fybI</code> (shadcn
          base-nova, neutral base, amber primary), plus status tones the preset
          didn’t have. The values below are read from{" "}
          <code className="font-mono text-sm">app/globals.css</code> (the
          preset) and <code className="font-mono text-sm">app/kit.css</code>{" "}
          (the tones) when the page renders, so they can’t go stale.
        </p>
      }
    >
      <DocSection
        id="tones-in-use"
        title="Five tones"
        description="Every status vocabulary maps onto these. Pick by what the operator should do, not by what the backend calls the state."
      >
        <ul className="surface-divided">
          {TONES.map((item) => (
            <li
              key={item.tone}
              // Badge, key and description each in their own column, so
              // every description starts at the same x (DESIGN.md §10).
              className="grid grid-cols-[6rem_4rem_minmax(0,1fr)] items-start gap-x-4 bg-card px-4 py-3"
            >
              <span className="cell-line">
                <StatusBadge look={{ tone: item.tone, label: item.label }} />
              </span>
              <code className="cell-line font-mono text-xs">{item.tone}</code>
              <span className="text-sm leading-6 text-muted-foreground">
                {item.use}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      {GROUPS.map((group) => (
        <DocSection
          key={group.id}
          id={group.id}
          title={group.title}
          description={group.description}
        >
          {/* A table in one surface: the header row is inside it, on
              bg-muted/50, and the first column starts at pl-4 (DESIGN.md §3,
              §10). */}
          <div className="overflow-clip surface">
            <Table aria-label={`${group.title} tokens`} className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead>Token</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Value (light / dark)
                  </TableHead>
                  <TableHead className="w-20 sm:w-28">Light</TableHead>
                  <TableHead className="w-20 sm:w-28">Dark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.names
                  .map((name) => tokens.get(name))
                  .filter((token): token is Token => Boolean(token))
                  .map((token) => (
                    <TokenRow key={token.name} token={token} />
                  ))}
              </TableBody>
            </Table>
          </div>
        </DocSection>
      ))}

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: (
                <>
                  Use tokens: <code>bg-ok-bg text-ok-fg</code>, never{" "}
                  <code>bg-emerald-500/10</code>.
                </>
              ),
              why: "Hard-coded emerald/amber/rose maps drift apart from panel to panel. Tokens keep one meaning per colour in both themes.",
            },
            {
              rule: "Colour never carries meaning alone.",
              why: "Badges carry an icon and a word. Failed bars get a cap. In-progress states spin.",
            },
            {
              rule: "Primary is for the one main action per view.",
              why: "Secondary actions are outline or ghost. Destructive actions are tinted red and always confirmed.",
            },
            {
              rule: "Text on a tone background uses the -fg step.",
              why: "The solid step fails AA as text on white. The -fg step passes in both themes.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
