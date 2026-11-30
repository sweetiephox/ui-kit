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
import { DefinitionExample } from "@/components/examples/definition"
import { ErrorOutputExample } from "@/components/examples/error-output"
import { FactsExample } from "@/components/examples/facts"
import { KeyValueGridExample } from "@/components/examples/key-value-grid"
import { MetersExample } from "@/components/examples/meters"
import { OperatorNameExample } from "@/components/examples/operator-name"
import { StatsExample } from "@/components/examples/stats"
import { TimeExample } from "@/components/examples/time"

export const metadata: Metadata = { title: "Data display" }

export default function DataDisplayPage() {
  return (
    <DocPage
      title="Data display"
      lead="Figures, properties and timestamps. Hairline-divided cells instead of a card per fact, tabular numbers, mono identifiers, and an explicit dash for anything missing."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              A row of headline figures on a dashboard: <code>StatGrid</code> of{" "}
              <code>Stat</code>s.
            </>,
            <>
              The figures of one record under its header: <code>Facts</code>.
            </>,
            <>
              A record’s properties: <code>DefinitionList</code> of{" "}
              <code>Definition</code>s.
            </>,
            <>
              A flat config or arguments object: <code>KeyValueGrid</code>.
            </>,
            <>
              Usage against a ceiling: <code>Meter</code>. Any timestamp:{" "}
              <code>Time</code>.
            </>,
          ]}
          avoid={[
            {
              when: "A value over time.",
              instead: "a chart",
              href: "/components/charts",
            },
            {
              when: "Many records with the same fields.",
              instead: "a table",
              href: "/components/tables",
            },
            {
              when: "Code someone edits.",
              instead: "CodeEditor",
              href: "/components/inputs#code-editor",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="stats"
        title="Stat and StatGrid"
        description={
          <>
            Figures in a hairline grid. The hint line holds a unit, a comparison
            or a <code>Delta</code> against the median; a Delta is never
            coloured, because whether more is better depends on the figure.{" "}
            <code>href</code> makes the whole cell a link to the filtered list
            behind the number.
          </>
        }
      >
        <Example file="components/examples/stats.tsx">
          <StatsExample />
        </Example>
      </DocSection>

      <DocSection
        id="facts"
        title="Facts"
        description="The strip under a detail page’s header: two columns on phones, three on tablets, one row from lg. Each fact can carry a muted hint."
      >
        <Example file="components/examples/facts.tsx">
          <FactsExample />
        </Example>
      </DocSection>

      <DocSection
        id="definition"
        title="Definition and DefinitionList"
        description={
          <>
            Label over value, 2 columns on phones and up to 4 from sm (
            <code>columns</code>). <code>hint</code> explains the label on
            hover; <code>span</code> takes a full row for chip lists.
          </>
        }
      >
        <Example file="components/examples/definition.tsx">
          <DefinitionExample />
        </Example>
      </DocSection>

      <DocSection
        id="key-value-grid"
        title="KeyValueGrid"
        description={
          <>
            Any flat record: keys in <code>order</code> first, the rest A–Z;
            lists as tags; <code>compare</code> marks keys that differ;{" "}
            <code>raw</code> adds a “JSON” disclosure. <code>inline</code>{" "}
            prints one line for headers and cells.
          </>
        }
      >
        <Example file="components/examples/key-value-grid.tsx">
          <KeyValueGridExample />
        </Example>
      </DocSection>

      <DocSection
        id="meters"
        title="Meter"
        description={
          <>
            Usage against a ceiling. At <code>warnAt</code> (a share of{" "}
            <code>max</code>) the bar and the value text turn orange together.{" "}
            <code>format</code> prints the value, <code>note</code> adds a line
            under it.
          </>
        }
      >
        <Example file="components/examples/meters.tsx">
          <MetersExample />
        </Example>
      </DocSection>

      <DocSection
        id="time"
        title="Time and OperatorName"
        description={
          <>
            <code>Time</code> prints UTC with the exact stamp in a tooltip:{" "}
            <code>slot</code> (default), <code>ago</code>, <code>day</code>,{" "}
            <code>stamp</code>. “Now” comes from <code>PanelProvider</code> (the
            server’s clock), so the server render and hydration agree.{" "}
            <code>OperatorName</code> prints an identity from the proxy header
            consistently.
          </>
        }
      >
        <Example file="components/examples/time.tsx">
          <TimeExample />
        </Example>
        <Example file="components/examples/operator-name.tsx">
          <OperatorNameExample />
        </Example>
      </DocSection>

      <DocSection
        id="error-output"
        title="ErrorBlock"
        description="Raw backend output: wrapped, height-capped, copyable, labelled. On detail pages for the last error and in forms for a failed dry run."
      >
        <Example file="components/examples/error-output.tsx">
          <ErrorOutputExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Missing",
              what: (
                <>
                  Formatters print “—” for null and undefined. Unknown is never
                  zero.
                </>
              ),
            },
            {
              state: "No baseline",
              what: <>Delta says “no median yet” instead of 0%.</>,
            },
            {
              state: "Loading",
              what: (
                <>
                  <code>PageSkeleton stats</code> reserves the StatGrid’s
                  height, so nothing jumps when figures arrive.
                </>
              ),
            },
            {
              state: "Empty record",
              what: (
                <>
                  KeyValueGrid’s <code>empty</code> line (“No values.”), not a
                  blank box.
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
              <>
                Reaches a Stat with <code>href</code> (the whole cell is one
                link), copy buttons and KeyValueGrid’s JSON disclosure.
              </>,
            ],
            [
              "Enter / Space",
              "Opens the JSON disclosure; Enter follows a Stat link.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "A row of equal figures, no hero number.",
              why: "Operators scan a row. One giant gradient figure hides the others.",
            },
            {
              rule: "Identifiers mono, numbers tabular.",
              why: "A name reads as the exact string the API takes; digits line up in columns.",
            },
            {
              rule: "Times are UTC and say so once per page.",
              why: "The tooltip carries the full stamp; never mix local and UTC on one screen.",
            },
          ]}
        />
        <DesignRef section="Type, Components › Data display" />
      </DocSection>
    </DocPage>
  )
}
