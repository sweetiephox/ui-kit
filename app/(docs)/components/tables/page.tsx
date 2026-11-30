import { Suspense } from "react"
import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { BulkActionsExample } from "@/components/examples/bulk-actions"
import { ColumnVisibilityExample } from "@/components/examples/column-visibility"
import { FilterBarExample } from "@/components/examples/filter-bar"
import { ListTableExample } from "@/components/examples/list-table"
import { NodeTable } from "@/components/examples/node-table"
import { VirtualTableExample } from "@/components/examples/virtual-table"
import { NODES, summaryOf } from "@/lib/demo-data"

export const metadata: Metadata = { title: "Tables" }

const SAMPLE = NODES.slice(0, 30).map(summaryOf)

export default function TablesPage() {
  return (
    <DocPage
      title="Tables"
      lead="The most-built screen in any panel: a bordered table of records with a filter row, whole-row links to the detail page and a menu per row. Three tables share one look; pick by where the paging happens."
    >
      <DocSection
        id="which"
        title="Which table"
        description="Decide by who pages and how many rows there are."
      >
        <UseWhen
          use={[
            <>
              <code>DataTable</code>: a client list up to a few thousand rows,
              sorted, filtered and paged in the browser (TanStack Table v9).
            </>,
            <>
              <code>ListTable</code>: the server sorts and pages with cursors
              (jobs, events, audit logs, any list that grows).
            </>,
            <>
              <code>VirtualTable</code>: one long client list (10k+) that must
              scroll as a whole; one-line fixed-height rows.
            </>,
          ]}
          avoid={[
            {
              when: "A handful of properties of one record.",
              instead: "DefinitionList",
              href: "/components/data-display#definition",
            },
            {
              when: "Past what the browser can hold.",
              instead: "ListTable with a Pager",
              href: "#list-table",
            },
            {
              when: "A short list on a card.",
              instead: "CappedList",
              href: "/components/lists#capped-list",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="data-table"
        title="DataTable"
        description={
          <>
            Columns are TanStack <code>Columns&lt;T&gt;</code>;{" "}
            <code>meta</code> sets <code>align</code>, responsive{" "}
            <code>className</code>, <code>label</code> and <code>hideable</code>
            . <code>rowHref</code> and <code>rowLabel</code> make each row a
            link. A null value sorts last (<code>sortUndefined</code>). The
            state chips and search here live in the URL.
          </>
        }
      >
        <Example
          file="components/examples/node-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <Suspense>
            <NodeTable nodes={SAMPLE} hrefBase="/demo/nodes" />
          </Suspense>
        </Example>
      </DocSection>

      <DocSection
        id="list-table"
        title="ListTable and Pager"
        description={
          <>
            Renders the page it is given. <code>sort</code> is the API’s form (
            <code>-started</code>); header buttons cycle it through{" "}
            <code>onSortChange</code>, <code>sortFirst</code> picks the first
            direction. <code>useCursorPager</code> keeps the cursor stack so
            “Newer” returns to the exact page, and resets on new filters.{" "}
            <code>mobileRow</code> renders two-line rows on phones.
          </>
        }
      >
        <Example
          file="components/examples/list-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <ListTableExample />
        </Example>
      </DocSection>

      <DocSection
        id="filter-bar"
        title="FilterBar"
        description={
          <>
            <code>primary</code> (the state chips with counts) always shows; the
            fields sit in one row from md and fold into a “Filters (n)” sheet
            below it. Clear filters ends the row, disabled while nothing is set,
            and hands focus to the first control. A bar with one field keeps it
            inline. The list page wires it to the URL.
          </>
        }
      >
        <Example file="components/examples/filter-bar.tsx">
          <FilterBarExample />
        </Example>
      </DocSection>

      <DocSection
        id="columns"
        title="Column visibility"
        description={
          <>
            <code>columnsKey</code> adds a Columns menu and remembers the choice
            per table in localStorage (versioned, hidden ids only, so new
            columns show). The server and the first paint use the defaults. The
            name column is <code>hideable: false</code>; a column hidden by
            width keeps that when shown; the menu hides where{" "}
            <code>mobileRow</code> takes over.
          </>
        }
      >
        <Example
          file="components/examples/column-visibility.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <ColumnVisibilityExample />
        </Example>
      </DocSection>

      <DocSection
        id="selection"
        title="Selection and bulk actions"
        description={
          <>
            <code>useRowSelection</code> plus <code>selection</code> and{" "}
            <code>bulkActions</code>: a checkbox column, Shift-click ranges, a
            page checkbox, and the sticky <code>BulkBar</code>. Keyed by row id,
            so polls and sorting keep it; a new search clears it. Delete
            confirms with the names, asks to type the phrase past 10 rows, and
            ends with an Undo toast. Actions are <code>BulkButton</code>s run
            one at a time through <code>useBulkRunner</code>; when the bar goes
            away, focus moves to the table.
          </>
        }
      >
        <Example
          file="components/examples/bulk-actions.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <BulkActionsExample />
        </Example>
      </DocSection>

      <DocSection
        id="virtual"
        title="VirtualTable"
        description={
          <>
            Only the rows in view are drawn: the same columns as DataTable,
            fixed <code>--row-h</code> rows, a sticky header, no selection and
            no pages. 20,000 sessions here.
          </>
        }
      >
        <Example
          file="components/examples/virtual-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <VirtualTableExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "First load",
              what: (
                <>
                  <code>loading</code> with no rows draws skeleton rows of the
                  loaded row’s height.
                </>
              ),
            },
            {
              state: "Refreshing",
              what: (
                <>
                  With rows, the table stays and is marked{" "}
                  <code>aria-busy</code>: a poll never blanks it.
                </>
              ),
            },
            {
              state: "Empty",
              what: (
                <>
                  No header over nothing: the <code>empty</code> message says
                  why and how to fix it.
                </>
              ),
            },
            {
              state: "No matches",
              what: (
                <>
                  <code>NoMatches</code> plus a Clear filters button.
                </>
              ),
            },
            {
              state: "Error",
              what: (
                <>
                  An <code>ErrorState</code> with Retry above the table, which
                  keeps the last good rows.
                </>
              ),
            },
            {
              state: "Selected",
              what: (
                <>
                  The BulkBar names the count (“4 nodes selected”), announces
                  it, and offers Clear. A filter change that clears it says
                  “Selection cleared: filter changed”.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            [
              "Tab",
              "Stops on each row’s link (inset ring), then on the controls inside the row.",
            ],
            [
              "↑ / ↓",
              "Move between rows; VirtualTable scrolls the next row into view.",
            ],
            [
              "Enter",
              "Opens the row. ⌘/Ctrl or middle click opens it in a new tab.",
            ],
            [
              "Space",
              "Toggles a focused row checkbox; Shift+click selects a range.",
            ],
            [
              "↑ / ↓ on a checkbox",
              "Move to the checkbox of the row above or below.",
            ],
            [
              "Esc",
              "Clears the selection, from the table or the bulk bar.",
            ],
            [
              "F6",
              "Reaches the Undo toast after a bulk action; it stays open while focused.",
            ],
            ["Enter / Space", "On a header button, cycles the sort."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "The row is a real link.",
              why: "RowLink keeps middle-click, open in a new tab and keyboard navigation working. Don’t also link the name cell.",
            },
            {
              rule: "Filter chips show counts.",
              why: "The filter doubles as a summary. A chip for a state with no rows stays visible.",
            },
            {
              rule: "Numbers right-aligned, identifiers mono.",
              why: "So digits line up, and a name reads as the exact string the API takes.",
            },
            {
              rule: "On phones, hide columns rather than squeezing them.",
              why: "Name, state and the main figure stay; the rest get hidden sm:table-cell or md:table-cell, or a mobileRow.",
            },
            {
              rule: "Selection only with a bulk action worth having.",
              why: "A checkbox column costs width on every row.",
            },
          ]}
        />
        <DesignRef section="Components › Tables" />
      </DocSection>
    </DocPage>
  )
}
