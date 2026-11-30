import type { Metadata } from "next"
import { PauseIcon } from "lucide-react"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  Rules,
  UseWhen,
} from "@/components/docs/doc"
import { ProjectCrumbs, ProjectPage } from "@/components/examples/crumbs"
import { EntityChipExample } from "@/components/examples/entity-chip"
import { JumpNavExample } from "@/components/examples/jump-nav"
import { TabsExample } from "@/components/examples/tabs"
import { PageHeader, Section } from "@/components/kit/page-header"
import { StatusBadge } from "@/components/kit/status-badge"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Navigation" }

export default function NavigationPage() {
  return (
    <DocPage
      title="Navigation"
      lead="How a reader moves: the shell’s sidebar and breadcrumb between sections, PageHeader’s back button up a level, tabs and jumps inside a page, entity chips across to related records."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              Sections of the panel: <code>AppShell</code> nav groups (about
              eight links).
            </>,
            <>
              Views of one record: <code>Tabs</code>. A parameter of one view:{" "}
              <code>Segmented</code>.
            </>,
            <>
              A long page’s sections: <code>JumpNav</code> pills under the
              header.
            </>,
            <>
              A link to another record inside text, a cell or a card:{" "}
              <code>EntityChip</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Create, edit or detail pages as sidebar links.",
              instead: "a button on the section page",
              href: "/components/buttons#when",
            },
            {
              when: "Opening a whole row of a list.",
              instead: "RowLink in a table",
              href: "/components/tables#list-table",
            },
            {
              when: "Filtering a list.",
              instead: "FilterBar",
              href: "/components/tables#filter-bar",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="shell"
        title="AppShell"
        description={
          <>
            The sidebar (product icon and name on one line, grouped nav, an
            optional footer such as <code>OperatorBadge</code>) and a sticky
            h-12 top bar with the toggle, the breadcrumb and page actions. It
            folds to an icon rail on desktop (⌘B) and on tablets, and becomes a
            sheet below md. Props worth knowing: <code>crumbs</code> renames
            path segments, <code>breadcrumb</code> replaces the breadcrumb (with{" "}
            <code>PanelBreadcrumb</code> so pages can name ids through{" "}
            <code>SetCrumb</code>), <code>autoCollapse</code> folds to the rail
            between md and lg (on by default with the icon rail),{" "}
            <code>commandPalette</code> adds ⌘K. This page runs in one; the
            layout below is a panel’s.
          </>
        }
      >
        <Source file="components/examples/sidebar-auto-collapse.tsx" />
      </DocSection>

      <DocSection
        id="page-header"
        title="PageHeader and Section"
        description={
          <>
            Every page starts with a PageHeader: <code>back</code> retraces the
            tab’s journey (with its filters) and falls back to the link given;{" "}
            <code>mono</code> for identifier titles; <code>meta</code> for
            badges beside the title; <code>actions</code> on the title line;{" "}
            <code>status</code> for a live line such as Freshness.{" "}
            <code>Section</code> is a titled block with an anchor id that labels
            its region.
          </>
        }
      >
        <Example>
          <div className="grid gap-6">
            <PageHeader
              mono
              back={{ href: "/demo/nodes", label: "All nodes" }}
              title="fra-edge-02"
              meta={<StatusBadge look={{ tone: "ok", label: "serving" }} />}
              description="EU Central · version 2.14.1 · owned by edge-ops"
              actions={
                <Button variant="outline">
                  <PauseIcon data-icon="inline-start" aria-hidden />
                  Drain
                </Button>
              }
            />
            <Section
              id="nav-section-sample"
              title="Probes"
              description="Every 10 minutes for the last 6 hours."
            >
              <p className="text-sm text-muted-foreground">Section content.</p>
            </Section>
          </div>
        </Example>
      </DocSection>

      <DocSection
        id="crumbs"
        title="Breadcrumb names"
        description={
          <>
            The group is a label, ancestors are ghost-button links (a surface on
            hover and focus, never underlined text) and the current page is a
            label. Phones show the last crumb, sm adds the first, lg the rest.
            Path segments show decoded; a detail page whose segment is an id
            names itself with <code>SetCrumb</code> (and{" "}
            <code>NotFoundCrumb</code> on its 404).
          </>
        }
      >
        <Example file="components/examples/crumbs.tsx" bleed>
          {/* The top bar as /projects/1042 shows it, then the page. */}
          <div className="flex h-12 items-center border-b px-4 sm:px-6">
            <ProjectCrumbs />
          </div>
          <div className="p-4 sm:p-6">
            <ProjectPage />
          </div>
        </Example>
      </DocSection>

      <DocSection
        id="tabs"
        title="Tabs and Segmented"
        description={
          <>
            <code>Tabs</code> split one record into views; they never move
            between records. <code>Segmented</code> switches a parameter such as
            the time range: a radiogroup with a roving tab stop. Both use the
            muted track.
          </>
        }
      >
        <Example file="components/examples/tabs.tsx">
          <TabsExample />
        </Example>
      </DocSection>

      <DocSection
        id="jump-nav"
        title="JumpNav"
        description="In-page jumps as # pills, so they never read as links that leave the page. Sections land clear of the top bar."
      >
        <Example file="components/examples/jump-nav.tsx">
          <JumpNavExample />
        </Example>
      </DocSection>

      <DocSection
        id="entity-chip"
        title="EntityChip"
        description={
          <>
            A bordered h-6 pill with the kind’s icon, the name and an arrow:
            always one line, the full name in the tooltip. Declare the kinds
            once with <code>defineEntities</code>, then{" "}
            <code>{"<Chip to={{ kind, …params }} />"}</code> builds the URL.{" "}
            <code>muted</code> for an archived target, <code>trailing</code> for
            a short count.
          </>
        }
      >
        <Example file="components/examples/entity-chip.tsx">
          <EntityChipExample />
        </Example>
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            ["⌘+B / Ctrl+B", "Folds or unfolds the sidebar."],
            [
              "⌘+K / Ctrl+K",
              "Opens the command palette, when the shell has one.",
            ],
            ["Tab", "The skip link comes first and jumps to the content."],
            [
              "← / → / ↑ / ↓",
              "Move and select inside Tabs and Segmented; Home and End jump to the ends of Segmented.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Sidebar links are sections, never actions or sub-pages.",
              why: "“Enrol node” lives at /nodes/new, reached from the Nodes page. Nodes stays lit and the breadcrumb shows the chain.",
            },
            {
              rule: "Sidebar badges are counts that need action.",
              why: "Down nodes, drafts to review. A total is a stat on the page, not a badge.",
            },
            {
              rule: "Group the sidebar, about eight links.",
              why: "What the operator watches (Fleet) apart from how the panel runs (Settings). A panel that needs a tree is two panels.",
            },
            {
              rule: "Tabs never navigate between records.",
              why: "A tab that changes which record is shown is a link; use the list or an EntityChip.",
            },
          ]}
        />
        <DesignRef section="Spacing and layout › Shell, Components › Shell and navigation" />
      </DocSection>
    </DocPage>
  )
}
