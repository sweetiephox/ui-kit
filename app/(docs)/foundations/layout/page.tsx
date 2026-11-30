import type { Metadata } from "next"

import { DocPage, DocSection, Rules } from "@/components/docs/doc"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const metadata: Metadata = { title: "Layout and shape" }

const RADII = [
  { name: "rounded-md", use: "chips inside controls, swatches" },
  { name: "rounded-lg", use: "buttons, inputs, menus (--radius)" },
  { name: "rounded-xl", use: "cards, tables, panels" },
  { name: "rounded-4xl", use: "badges and filter chips only" },
]

const SPACE = [
  { token: "gap-1.5 / 2", px: "6–8", use: "icon to label, badge groups" },
  {
    token: "gap-3 / 4",
    px: "12–16",
    use: "fields in a form, cells in a stat grid",
  },
  { token: "gap-6", px: "24", use: "cards in a grid" },
  { token: "gap-8", px: "32", use: "sections on a page (PAGE_CONTAINER)" },
]

export default function LayoutPage() {
  return (
    <DocPage
      title="Layout and shape"
      lead="A 4px grid, one content column, one scroller, borders instead of shadows, and two row heights."
    >
      <DocSection
        id="container"
        title="The page column"
        description={
          <>
            The sidebar is 16rem, or a 3rem icon rail when collapsed. Every
            panel page sits beside it in <code>PAGE_CONTAINER</code>:{" "}
            <code>max-w-[96rem]</code>, 16px gutters on phones, 24px from{" "}
            <code>sm</code> and 32px from <code>lg</code>, 24px top, 64px
            bottom, 32px between sections. Forms and settings cap their own
            column (<code>max-w-2xl</code>) inside it.
          </>
        }
      >
        <div className="flex overflow-hidden surface">
          <div className="hidden w-32 shrink-0 flex-col gap-2 border-r bg-sidebar p-3 text-xs text-muted-foreground sm:flex">
            <div className="h-6 rounded bg-primary/70" />
            sidebar · 16rem
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-3 rounded bg-foreground/10" />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">
              top bar · h-12 · toggle, section, actions
            </div>
            <div className="mx-auto grid max-w-md gap-2 px-4 py-6">
              <div className="h-6 w-40 rounded bg-foreground/15" />
              <div className="h-3 w-64 max-w-full rounded bg-foreground/10" />
              {/* A stat strip: a framed surface-divided, like the real one. */}
              <div className="mt-4 surface-divided grid-cols-4 rounded-lg">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-10" />
                ))}
              </div>
              <div className="mt-4 h-24 rounded-lg ring-1 ring-foreground/10" />
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="spacing"
        title="Spacing"
        description="Tailwind’s 4px scale, with four steps doing almost all the work."
      >
        <ul className="surface-divided">
          {SPACE.map((item) => (
            <li
              key={item.token}
              className="grid grid-cols-[7rem_3rem_minmax(0,1fr)] items-center gap-4 bg-card px-4 py-3 text-sm"
            >
              <code className="font-mono text-xs">{item.token}</code>
              <span className="text-muted-foreground tabular-nums">
                {item.px}
              </span>
              <span className="text-muted-foreground">{item.use}</span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="surfaces"
        title="Surfaces"
        description={
          <>
            Two levels only. The page is <code>bg-background</code>. Anything
            framed on it (cards, tables, stat strips, lists) is a{" "}
            <code>surface</code>: <code>bg-card</code>, a 1px ring and{" "}
            <code>rounded-xl</code>. Inside a surface, the header row and footer
            use <code>bg-muted/50</code> and hover rows use{" "}
            <code>bg-muted/50</code>. A table is never darker than the card
            beside it.
          </>
        }
      >
        <div className="grid gap-4 rounded-xl border border-dashed bg-background p-4 sm:grid-cols-2">
          <div className="grid gap-1 surface p-4">
            <code className="font-mono text-xs">surface</code>
            <span className="text-sm text-muted-foreground">
              Cards, table frames, panels
            </span>
          </div>
          <div className="surface-divided grid-cols-2">
            <div className="grid gap-1 p-4">
              <code className="font-mono text-xs">surface-divided</code>
              <span className="text-sm text-muted-foreground">Stat strips</span>
            </div>
            <div className="grid gap-1 p-4">
              <span className="text-xs text-muted-foreground">cell</span>
              <span className="text-sm">hairline gaps</span>
            </div>
          </div>
          <div className="overflow-hidden surface sm:col-span-2">
            <div className="border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
              header row · bg-muted/50
            </div>
            <div className="px-4 py-2 text-sm">row on the card background</div>
            <div className="border-t bg-muted/50 px-4 py-2 text-sm">
              hovered row · bg-muted/50
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="shape"
        title="Shape"
        description="The radius grows with the size of the thing. A button never has the same radius as the card it sits in."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {RADII.map((item) => (
            <div key={item.name} className="grid gap-2">
              <div
                className={`${item.name} h-16 border-2 border-primary/60 bg-primary/10`}
              />
              <code className="font-mono text-xs">{item.name}</code>
              <span className="text-xs text-muted-foreground">{item.use}</span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection
        id="density"
        title="Controls and rows"
        description={
          <>
            Controls are <code>h-8</code> (32px) by default and <code>h-7</code>{" "}
            when small; one row of a filter bar or toolbar uses one height.
            Table rows are 44px (<code>--row-h</code>: one 24px line centred),
            and 36px under <code>table-dense</code> for tables inside cards,
            popovers and sheets. Icons are <code>size-4</code> in controls and{" "}
            <code>size-3</code> in badges.
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button size="xs">xs · h-6</Button>
          <Button size="sm">sm · h-7</Button>
          <Button>default · h-8</Button>
          <Button size="lg">lg · h-9</Button>
        </div>
        {/* The real Table, so the geometry is the kit's: 44px regular rows
            under an h-9 head, 36px dense rows under an h-8 head, each row's
            1px border inside its height. Stacked, not side by side: the two
            frames have different heights by design (DESIGN.md §5 Side by
            side). */}
        <div className="grid gap-4">
          {[
            {
              name: "Regular",
              dense: false,
              caption: (
                <>
                  Regular row · 44px · lists, the page’s own tables · head{" "}
                  <code className="font-mono">h-9</code>
                </>
              ),
            },
            {
              name: "Dense",
              dense: true,
              caption: (
                <>
                  <code className="font-mono">table-dense</code> · 36px ·
                  tables inside cards and sheets · head{" "}
                  <code className="font-mono">h-8</code>
                </>
              ),
            },
          ].map((row) => (
            <figure key={row.name} className="grid gap-2">
              <div className="overflow-clip surface">
                <Table
                  aria-label={`${row.name} rows`}
                  className={row.dense ? "table-dense" : undefined}
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[0, 1].map((index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <div className="h-6 w-32 rounded bg-foreground/10" />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {index ? "1,240" : "87"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <figcaption className="text-xs text-muted-foreground">
                {row.caption}
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          On touch screens, give primary actions{" "}
          <code className="font-mono text-xs">size=&quot;lg&quot;</code> and
          keep 8px between neighbours. Panels are desk tools first, but they
          still have to work on a phone during an incident.
        </p>
      </DocSection>

      <DocSection
        id="scrolling"
        title="One scroller"
        description={
          <>
            The page itself never scrolls. The shell is one screen tall and only{" "}
            <code>#main</code>, the content under the 48px top bar, scrolls. The
            shell boxes around it use <code>overflow-clip</code>, not{" "}
            <code>overflow-hidden</code>: a hidden box is still a scroll
            container, so a <code>#hash</code> jump used to scroll it too and
            push the top bar off screen. Sticky things (an aside, a FormBar, a
            BulkBar) stick to <code>#main</code>.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: (
                <>
                  Anchored sections get <code>scroll-mt-*</code>.
                </>
              ),
              why: "A jumped-to heading lands below anything sticky above it: scroll-mt-4 under the bare top bar, scroll-mt-20 when a sticky save bar sits on top (settings below lg).",
            },
            {
              rule: (
                <>
                  Asides stick at <code>STICKY_TOP</code>.
                </>
              ),
              why: "One offset app-wide (lg:top-4, components/kit/layout.tsx), so every aside and table of contents lines up.",
            },
            {
              rule: "Frames clip, they don’t scroll.",
              why: "A rounded frame that must cut its corners uses overflow-clip, so a sticky child inside it still sticks. Only a table that is wider than its frame scrolls sideways, in its own scroller.",
            },
            {
              rule: "A new page starts at the top.",
              why: "ShellScrollReset scrolls #main to the top on a new pathname; a search-param change (a filter) keeps the position.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
