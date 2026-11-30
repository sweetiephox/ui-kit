import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
} from "@/components/docs/doc"
import { ToastsExample } from "@/components/examples/toasts"
import { UndoToastExample } from "@/components/examples/undo-toast"

export const metadata: Metadata = { title: "Copy" }

const FLOW = [
  {
    where: "Menu item",
    text: "Drain node",
    note: "the verb, nothing more: no ellipsis",
  },
  {
    where: "Dialog title",
    text: "Drain ams-edge-04?",
    note: "names the thing",
  },
  { where: "Dialog button", text: "Drain node", note: "the same verb" },
  {
    where: "Toast",
    text: "Drain started · ams-edge-04",
    note: "past tense; the object below",
  },
]

export default function CopyPage() {
  return (
    <DocPage
      title="Copy"
      lead="Words are the panel’s signposts. One verb per operation, the same nouns everywhere, and messages that say what happened and what to do next."
    >
      <DocSection
        id="verbs"
        title="One verb, all the way through"
        description="The verb an operator clicks is the verb the dialog asks about and the verb the toast reports. Renaming it on the way makes them wonder whether it was the same action."
      >
        <dl className="surface-divided">
          {FLOW.map((step) => (
            <div
              key={step.where}
              className="grid gap-1 bg-card px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="text-xs leading-5 text-muted-foreground">
                {step.where}
              </dt>
              <dd className="text-sm font-medium">{step.text}</dd>
              <dd className="text-xs leading-5 text-muted-foreground">
                {step.note}
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="toasts"
        title="Toasts"
        description="A toast reports a result. The title is the past tense of the verb; the object goes in the description; there are no links in it (a toast closes on its own). A failure says what failed in the server’s words. After a delete, an Undo that restores exactly what was removed."
      >
        <Example file="components/examples/toasts.tsx">
          <ToastsExample />
        </Example>
        <Example file="components/examples/undo-toast.tsx">
          <UndoToastExample />
        </Example>
      </DocSection>

      <DocSection id="pairs" title="Do and don’t">
        <Rules
          items={[
            {
              rule: "“Save node”, “Enrol node”",
              why: "Not “Submit” or “OK”. A button says what happens.",
            },
            {
              rule: "No ellipsis on labels",
              why: "“Delete node” both opens the confirm and, inside it, does the deed. A label never ends in “…”; that is for work in progress (“Saving…”).",
            },
            {
              rule: "“Node deleted” · ams-edge-04",
              why: "Not “Success!” or “The node was deleted successfully”.",
            },
            {
              rule: "“Couldn’t drain ams-edge-04” · “ams-edge-04 is already draining.”",
              why: "Not “Oops, something went wrong”. Errors don’t apologise and are never vague.",
            },
            {
              rule: "Hint: “Part of a name, or a * pattern”",
              why: "Not “e.g. ams-edge-01”. A placeholder with sample data reads as a value someone typed.",
            },
            {
              rule: "One search grammar",
              why: "Every search box takes part of a name, and * / ? patterns where the server supports them. Say it the same way on every page.",
            },
            {
              rule: "“3 nodes selected”, “135 nodes”",
              why: "Real counts with plural(): never “3 node(s)” and never a bare number without its noun.",
            },
            {
              rule: "Nouns the panel defines keep their capital",
              why: "If a panel names a concept (a Squad, a Schema), it is capitalised everywhere it appears. Plain words (node, job) stay lower case.",
            },
            {
              rule: "“No nodes enrolled yet” + Enrol node",
              why: "An empty screen invites the next action. “No data” says nothing.",
            },
            {
              rule: "Sentence case, no ALL CAPS",
              why: "Titles, buttons, menu items, headers.",
            },
          ]}
        />
        <DesignRef section="Voice and copy" />
      </DocSection>
    </DocPage>
  )
}
