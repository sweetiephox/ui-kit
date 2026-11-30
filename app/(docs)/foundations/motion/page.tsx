import type { Metadata } from "next"

import { Code } from "@/components/docs/code"
import {
  DesignRef,
  DOC_ROW,
  DocPage,
  DocSection,
  Rules,
} from "@/components/docs/doc"

export const metadata: Metadata = { title: "Motion" }

const ALLOWED = [
  {
    what: "Page entrance",
    how: "animate-page-in on <main>: 160ms, opacity only",
    why: "Nothing moves, so a skeleton → content swap never shifts the layout.",
  },
  {
    what: "Menus, popovers, selects",
    how: "Base UI data-open / data-closed: fade + zoom-in-95, ~100ms",
    why: "Shows where the popup came from.",
  },
  {
    what: "Dialogs and sheets",
    how: "fade + zoom (dialog), slide from the edge (sheet)",
    why: "Says the page underneath is waiting.",
  },
  {
    what: "BulkBar",
    how: "fade-in + slide-in-from-bottom-2 when the first row is selected",
    why: "Draws the eye to where the actions appeared.",
  },
  {
    what: "Busy states",
    how: "Spinner, the Freshness icon, busy StatusBadges spin",
    why: "Something is happening right now; it stops when it’s done.",
  },
  {
    what: "Row hover",
    how: "row-host background, 150ms",
    why: "Tells a whole-row link from a plain row.",
  },
]

export default function MotionPage() {
  return (
    <DocPage
      title="Motion"
      lead="One entrance, and otherwise motion only answers something the operator did. A panel that moves on its own reads as busy, and busy reads as broken."
    >
      <DocSection
        id="allowed"
        title="What may move"
        description="This is the whole list. Anything else stays still."
      >
        <dl className="surface-divided">
          {ALLOWED.map((item) => (
            <div key={item.what} className={DOC_ROW}>
              <dt className="text-sm font-medium">{item.what}</dt>
              <dd className="grid gap-0.5 text-sm">
                <span className="font-mono text-xs">{item.how}</span>
                <span className="text-muted-foreground">{item.why}</span>
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="reduced"
        title="Reduced motion"
        description={
          <>
            Under <code>prefers-reduced-motion: reduce</code>, kit.css cuts
            every animation and transition to 0.01ms and turns smooth scrolling
            off, globally. Components need no checks of their own; spinners
            still show their state, they just don’t turn.
          </>
        }
      >
        <Code
          lang="css"
          code={`/* app/kit.css */
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`}
        />
      </DocSection>

      <DocSection
        id="no-flicker"
        title="No flicker"
        description="Most unwanted motion isn’t an animation: it is the page changing under the reader after it appeared. These rules keep the first paint final."
      >
        <Rules
          items={[
            {
              rule: "The server and the browser agree on the time.",
              why: "Relative times are measured against the panel’s now (PanelProvider now, DEMO_NOW in the showcase), never Date.now() during render. Otherwise “4m ago” changes to “5m ago” on hydration.",
            },
            {
              rule: "Browser-only values have a server snapshot.",
              why: "useSyncExternalStore with a getServerSnapshot (column choices, the ⌘ / Ctrl label, Freshness’s clock): the server and the first client paint use the default, then the stored value applies once.",
            },
            {
              rule: "The skeleton shows on the first load only.",
              why: "usePoll().initial is true until the first answer; a refresh keeps the data on screen and spins Freshness. useLive seeds the server’s payload so there is no skeleton at all.",
            },
            {
              rule: "Skeletons have the loaded page’s heights.",
              why: "PageSkeleton rows are the 44px row and rowHeight its content, so the table lands where the bars were. See Patterns › States.",
            },
            {
              rule: "A filter change keeps the old rows, marked busy.",
              why: "The list never blanks between two answers; aria-busy is set until the new page lands.",
            },
            {
              rule: "The sidebar’s first fold is instant.",
              why: "SidebarAutoCollapse folds at tablet width on mount without the width transition (data-sidebar-instant), so a page never opens with the nav sliding shut.",
            },
          ]}
        />
        <DesignRef section="Motion" />
      </DocSection>
    </DocPage>
  )
}
