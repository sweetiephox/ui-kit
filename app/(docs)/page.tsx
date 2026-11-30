import { DocPage, DocSection, NextLink, Rules } from "@/components/docs/doc"
import { RowLink } from "@/components/kit/row-link"

const SECTIONS = [
  {
    href: "/foundations/color",
    title: "Foundations",
    body: "Colour, type, layout, motion and icons: the tokens every screen is built from.",
  },
  {
    href: "/components/buttons",
    title: "Components",
    body: "Each kit component with when to use it, its states, its keys and its rules.",
  },
  {
    href: "/patterns/list-page",
    title: "Patterns",
    body: "Components composed into real screens: list, detail, forms, settings, dashboard, data.",
  },
  {
    href: "/layouts",
    title: "Screens",
    body: "A live demo panel on a mock backend, built only from the kit.",
  },
]

export default function OverviewPage() {
  return (
    <DocPage
      title="The admin kit"
      lead={
        <>
          <p>
            Every internal admin panel is the same app: a shell, lists, detail
            pages, forms and settings over one backend. This project is that
            app, written down once. It holds the theme, the layouts, the
            components and the logic new panels start from.
          </p>
          <p className="mt-3">
            Copy what you need from{" "}
            <code className="font-mono text-sm">components/kit</code>,{" "}
            <code className="font-mono text-sm">lib</code> and{" "}
            <code className="font-mono text-sm">hooks</code>. Everything shown
            here is the real component, not a picture of it.
          </p>
        </>
      }
    >
      <DocSection
        id="what-is-here"
        title="What is here"
        description="Four sections, in the order you need them when building a panel."
      >
        <ul className="surface-divided sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <li
              key={section.href}
              className="row-host grid h-full gap-1 bg-card p-4"
            >
              <RowLink href={section.href} label={`Open ${section.title}`} />
              <span className="font-medium">{section.title}</span>
              <span className="text-sm text-muted-foreground">
                {section.body}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="direction"
        title="Direction"
        description="An operator’s console: dense, factual and calm. It says what state things are in and how old that knowledge is."
      >
        <Rules
          items={[
            {
              rule: "Legible at a glance.",
              why: "State, age and figures read before anything else: a badge with a word, “updated 12s ago”, numbers that line up.",
            },
            {
              rule: "Never decorative.",
              why: "Neutral greys, one amber accent, borders over shadows. No gradients, no hero numbers, no card per fact.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="how-to-start"
        title="How to start"
        description={
          <>
            Scaffold with the preset, run <code>bin/new-panel</code>, fill in{" "}
            <code>kit.config.ts</code>, then build the first screen from the
            list-page pattern. The checklist has every command.
          </>
        }
      >
        <NextLink href="/start" label="New panel checklist" />
      </DocSection>

      <DocSection
        id="decisions"
        title="Decisions this kit makes"
        description="Each rule settles a question once, so panels don’t drift apart."
      >
        <Rules
          items={[
            {
              rule: "No login in the panel.",
              why: "A web UI for people is an mTLS site: the proxy checks the client certificate before anything reaches the app. No login page, no session, no sign-out. If a panel needs to know who is using it, the proxy passes the verified identity in a header (kit.config.ts operatorHeader, lib/operator.ts).",
            },
            {
              rule: "One theme: preset b5fybI (base-nova, neutral, amber).",
              why: "Panels are told apart by their name and icon at the top of the sidebar, never by a different accent.",
            },
            {
              rule: "Status colours come from five tones, never from raw Tailwind colours.",
              why: "A project maps its own vocabulary onto the five tones once (defineStatuses), so “failed” looks the same in every panel.",
            },
            {
              rule: "Warnings are orange, not amber.",
              why: "The primary colour is amber, and a warning must never look like a brand accent.",
            },
            {
              rule: "One sidebar shell for panels and docs alike.",
              why: "A sidebar holds grouped sections and attention counts, collapses to an icon rail, and becomes a sheet on phones. This showcase runs in the same AppShell.",
            },
            {
              rule: (
                <>
                  Identifiers in <code>font-mono</code>, every number in{" "}
                  <code>tabular-nums</code>.
                </>
              ),
              why: "Node, pool and job names must read as the exact string the API takes. Numbers in columns must line up.",
            },
            {
              rule: "Unknown is not zero.",
              why: "Formatters return “—” for missing values, and Delta says “no median yet” instead of 0%.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
