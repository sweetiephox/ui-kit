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
import { BarListExample } from "@/components/examples/bar-list"
import { BarStripExample } from "@/components/examples/bar-strip"
import { DayStripExample } from "@/components/examples/day-strip"
import { DayTimelineExample } from "@/components/examples/day-timeline"
import { ThresholdChartExample } from "@/components/examples/threshold-chart"
import { TimeSeriesExample } from "@/components/examples/time-series"
import { WeekGridExample } from "@/components/examples/week-grid"

export const metadata: Metadata = { title: "Charts" }

export default function ChartsPage() {
  return (
    <DocPage
      title="Charts"
      lead="Most charts here are divs: bars per probe, a strip per day, ranked bars. Recharts draws only what a div can’t: a time series and a value against its thresholds. The series that matters is amber; context is grey."
    >
      <DocSection id="when" title="Which one">
        <UseWhen
          use={[
            <>
              A few series over hours or days: <code>TimeSeries</code>.
            </>,
            <>
              One metric against warn and critical limits:{" "}
              <code>ThresholdChart</code>.
            </>,
            <>
              One bar per event (a probe, a run), coloured by verdict:{" "}
              <code>BarStrip</code>.
            </>,
            <>
              A ranked breakdown (sessions per region, time per step):{" "}
              <code>BarList</code>.
            </>,
            <>
              The worst outcome per day over weeks: <code>DayStrip</code>.
            </>,
            <>
              When scheduled work fires: <code>WeekGrid</code> for the week,{" "}
              <code>DayTimeline</code> for one day.
            </>,
          ]}
          avoid={[
            {
              when: "More than three series.",
              instead: "a table",
              href: "/components/tables",
            },
            {
              when: "Usage against one ceiling.",
              instead: "Meter",
              href: "/components/data-display#meters",
            },
            {
              when: "Long-range trends and ad-hoc queries.",
              instead: "the metrics dashboards",
              href: "/patterns/dashboard",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="time-series"
        title="TimeSeries"
        description={
          <>
            Recharts through the shadcn chart. The series that matters is{" "}
            <code>var(--chart-value)</code>, the others the grey{" "}
            <code>--chart-*</code> scale. <code>summary</code> is required: it
            is the chart’s text equivalent. Ticks are evenly spaced round times
            (<code>timeTicks</code>): hours with the day at midnight up to two
            days, then days.
          </>
        }
      >
        <Example file="components/examples/time-series.tsx">
          <TimeSeriesExample />
        </Example>
      </DocSection>

      <DocSection
        id="threshold-chart"
        title="ThresholdChart"
        description={
          <>
            The value line, an optional dashed baseline, the current{" "}
            <code>limits</code> as reference lines over shaded zones (up to
            four: <code>warn_above</code>, <code>crit_above</code>,{" "}
            <code>warn_below</code>, <code>crit_below</code>). Points over a
            limit fill in their tone. Points with <code>href</code> are links;
            per-point <code>limits</code> keep an old point judged by the limits
            of its day.
          </>
        }
      >
        <Example file="components/examples/threshold-chart.tsx">
          <ThresholdChartExample />
        </Example>
      </DocSection>

      <DocSection
        id="bar-strip"
        title="BarStrip"
        description="One bar per event, oldest on the left, coloured by verdict and scaled to the peak, which is printed. Each bar is a list item named by its label, also its tooltip. A failed event gets a cap, so the strip reads without colour."
      >
        <Example file="components/examples/bar-strip.tsx">
          <BarStripExample />
        </Example>
      </DocSection>

      <DocSection
        id="bar-list"
        title="BarList"
        description={
          <>
            Horizontal grey bars on one shared grid (label, bar, value); the
            label and value carry the meaning, the bar the proportion. Name it
            with <code>labelledBy</code>. A non-zero share is drawn at least 2%
            long.
          </>
        }
      >
        <Example file="components/examples/bar-list.tsx">
          <BarListExample />
        </Example>
      </DocSection>

      <DocSection
        id="day-strip"
        title="DayStrip"
        description="The worst tone per UTC day, one thin cell each. Height carries the tone too (danger full, warn 60%, ok a hairline), so it reads in greyscale; a missing day is a dotted cell. One image with a computed text summary."
      >
        <Example file="components/examples/day-strip.tsx">
          <DayStripExample />
        </Example>
      </DocSection>

      <DocSection
        id="week-grid"
        title="WeekGrid and DayTimeline"
        description={
          <>
            Both read a 5-field UTC cron through <code>lib/schedule.ts</code>.
            WeekGrid shades days × 24 hours by count; picking a cell narrows to
            that day and hour. DayTimeline draws one row per item on a 24-hour
            axis, close fires merged, with a now line on today.
          </>
        }
      >
        <Example file="components/examples/week-grid.tsx">
          <WeekGridExample />
        </Example>
        <Example file="components/examples/day-timeline.tsx">
          <DayTimelineExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "No data",
              what: (
                <>
                  A null value is a gap (TimeSeries, ThresholdChart) or an empty
                  cell (BarStrip, DayStrip), never a zero.
                </>
              ),
            },
            {
              state: "Not judged",
              what: (
                <>
                  ThresholdChart points with <code>judged: false</code> get
                  faint ticks and a hollow grey dot.
                </>
              ),
            },
            {
              state: "Loading",
              what: (
                <>
                  Reserve the chart’s height in the card (a Skeleton of the same
                  height), so the page doesn’t jump.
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
              "ThresholdChart with linked points is one tab stop (the newest point); WeekGrid’s cells are one tab stop.",
            ],
            [
              "← / →",
              "Move between ThresholdChart points; arrows move between WeekGrid cells.",
            ],
            [
              "Home / End",
              "Jump to the first or last point, or a WeekGrid row’s ends.",
            ],
            ["Enter", "Opens the focused point, or picks the WeekGrid cell."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Print the scale.",
              why: "Peaks, the date range and units appear as text, never only in a tooltip.",
            },
            {
              rule: "Every chart has a text equivalent.",
              why: "A summary prop or a figcaption that states the figures a sighted reader would take away.",
            },
            {
              rule: "One accent, the rest grey.",
              why: "The series that matters is primary; colour for verdicts comes from the five tones only.",
            },
            {
              rule: "Heavy dashboards belong in the metrics stack.",
              why: "A panel shows what’s needed to act; link out for long ranges.",
            },
          ]}
        />
        <DesignRef section="Tokens, Components › Charts" />
      </DocSection>
    </DocPage>
  )
}
