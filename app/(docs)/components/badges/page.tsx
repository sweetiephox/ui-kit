import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { StatusBadgesExample } from "@/components/examples/status-badges"
import { TagExample } from "@/components/examples/tag"
import { VocabularyExample } from "@/components/examples/vocabulary"

export const metadata: Metadata = { title: "Badges" }

export default function BadgesPage() {
  return (
    <DocPage
      title="Badges"
      lead="Three kinds of pill: StatusBadge for a state, Tag for a label someone typed, plain Badge for a fixed category. Each panel maps its own state words onto five shared tones once."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The state of a record (serving, down, failed):{" "}
              <code>StatusBadge</code>, or <code>StatusDot</code> in dense rows
              and legends.
            </>,
            <>
              Free-form labels on a record (tags, owners): <code>Tag</code>.
            </>,
            <>
              A fixed category with no verdict (role, kind): plain{" "}
              <code>Badge</code>.
            </>,
          ]}
          avoid={[
            {
              when: "A filter someone clicks to narrow a list.",
              instead: "FilterChips",
              href: "/components/tables#filter-bar",
            },
            {
              when: "A link to another record.",
              instead: "EntityChip",
              href: "/components/navigation#entity-chip",
            },
            {
              when: "A shell-wide status with a popover (sync, health).",
              instead: "StatusChip",
              href: "/components/feedback#status-chip",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="status-badge"
        title="StatusBadge and StatusDot"
        description={
          <>
            A tinted fill, an icon and the backend’s own word. In-progress
            states (<code>busy</code>) spin. A badge with children shows a count
            and takes a <code>title</code> naming it.
          </>
        }
      >
        <Example file="components/examples/status-badges.tsx">
          <StatusBadgesExample />
        </Example>
      </DocSection>

      <DocSection
        id="vocabulary"
        title="Declaring a vocabulary"
        description={
          <>
            <code>defineStatuses</code> maps each state to a tone and a label
            once per project. <code>statusOf(map, value)</code> turns a state
            the backend added later into <code>UNKNOWN_STATUS</code> instead of
            breaking the row.
          </>
        }
      >
        <Example file="components/examples/vocabulary.tsx">
          <VocabularyExample />
        </Example>
      </DocSection>

      <DocSection
        id="tag"
        title="Tag and Badge"
        description={
          <>
            <code>Tag</code> is the one label chip: a muted fill for a
            descriptive word, <code>dashed</code> for “not the normal case”
            (off, expired, removed). Never a link, never a status colour. Plain{" "}
            <code>Badge</code> variants: <code>outline</code> for categories,{" "}
            <code>secondary</code> for a region code, and no others: a state belongs
            in a StatusBadge, and amber is only the accent.
          </>
        }
      >
        <Example file="components/examples/tag.tsx">
          <TagExample />
        </Example>
      </DocSection>

      <DocSection
        id="sizes"
        title="Sizes"
        description={
          <>
            Two sizes: <code>compact</code> inside table rows and lists,{" "}
            <code>regular</code> beside a title or in a definition. The size
            comes from the nearest ancestor with <code>data-badge-size</code>{" "}
            (PageHeader and Definition set regular), so you rarely pass{" "}
            <code>size</code>.
          </>
        }
      >
        <StateList
          items={[
            {
              state: "No verdict",
              what: (
                <>
                  Paused, pending, skipped, not yet observed:{" "}
                  <code>neutral</code>. A check that never ran is never green.
                </>
              ),
            },
            {
              state: "Unknown value",
              what: (
                <>
                  <code>UNKNOWN_STATUS</code>: neutral, with the raw value as
                  its label.
                </>
              ),
            },
            {
              state: "Busy",
              what: (
                <>
                  A spinning icon (<code>busy: true</code>). Reduced motion
                  stops the spin, the word stays.
                </>
              ),
            },
            {
              state: "Empty tag list",
              what: <>Say so in muted text (“No tags”), not an empty gap.</>,
            },
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Choose the tone by what the operator should do.",
              why: "Down and failed are danger. Degraded is warn, because it still serves. Maintenance is neutral, because someone did it on purpose.",
            },
            {
              rule: "Nothing firing is neutral, not green.",
              why: "A green zero next to a list of checks reads as a claim that everything was checked.",
            },
            {
              rule: "Warn is orange, never amber.",
              why: "Amber is the brand accent; a warning must not look like a selected chip.",
            },
            {
              rule: "Badges are not buttons.",
              why: "A pill is never clickable. A filter is a FilterChip, a link is an EntityChip.",
            },
          ]}
        />
        <DesignRef section="Tokens, Controls and rows › Badges, Components › Badges and tags" />
      </DocSection>
    </DocPage>
  )
}
