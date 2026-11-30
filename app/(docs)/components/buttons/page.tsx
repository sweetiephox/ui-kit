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
import { ButtonsExample } from "@/components/examples/buttons"

export const metadata: Metadata = { title: "Buttons" }

export default function ButtonsPage() {
  return (
    <DocPage
      title="Buttons"
      lead={
        <p>
          <code className="font-mono text-sm">Button</code> from{" "}
          <code className="font-mono text-sm">components/ui</code> for actions,{" "}
          <code className="font-mono text-sm">LinkButton</code> for navigation
          that reads as an action,{" "}
          <code className="font-mono text-sm">CopyButton</code> for putting an
          identifier on the clipboard. Text is never clickable on its own.
        </p>
      }
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The one main action of a view: <code>default</code> (amber).
            </>,
            <>
              Secondary actions: <code>outline</code>; toolbars and rows:{" "}
              <code>ghost</code>.
            </>,
            <>
              Going to another page from a header or a card:{" "}
              <code>LinkButton</code>.
            </>,
            <>
              An identifier, address or token someone will paste:{" "}
              <code>CopyButton</code> beside it.
            </>,
          ]}
          avoid={[
            {
              when: "A whole row or card that opens a record.",
              instead: "RowLink",
              href: "/components/tables#list-table",
            },
            {
              when: "Choosing a parameter such as the time range.",
              instead: "Segmented",
              href: "/components/navigation#tabs",
            },
            {
              when: "Several actions on one record in a row.",
              instead: "RowMenu",
              href: "/components/overlays#row-menu",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="variants"
        title="Variants and sizes"
        description={
          <>
            Icons go before the label with{" "}
            <code>data-icon=&quot;inline-start&quot;</code> (after it with{" "}
            <code>inline-end</code>). Sizes: <code>default</code> h-8 in forms
            and headers, <code>sm</code> h-7 in toolbars and bulk bars,{" "}
            <code>xs</code> h-6 in dense spots; <code>icon</code>,{" "}
            <code>icon-sm</code>, <code>icon-xs</code> for icon-only buttons,
            which always carry an <code>aria-label</code>. There is no{" "}
            <code>link</code> variant.
          </>
        }
      >
        <Example file="components/examples/buttons.tsx">
          <ButtonsExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Busy",
              what: (
                <>
                  A <code>Spinner</code> replaces the icon and the button is
                  disabled until the request returns. The label keeps its verb
                  (“Saving…”).
                </>
              ),
            },
            {
              state: "Disabled",
              what: (
                <>
                  Say why next to it (a FormBar status, a hint). The default
                  variant turns muted when disabled, so it never reads as
                  available.
                </>
              ),
            },
            {
              state: "Primary only when useful",
              what: (
                <>
                  A Save with nothing to save is <code>outline</code> and
                  disabled; it turns default when the draft is dirty.
                </>
              ),
            },
            {
              state: "Copied",
              what: (
                <>
                  CopyButton’s icon becomes a check for 1.6 s; a refused
                  clipboard shows an error toast.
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
              "Reaches every button and link button, with the focus ring.",
            ],
            [
              "Enter / Space",
              "Activates a button. A LinkButton is a real link: Enter follows it.",
            ],
            [
              "⌘+Enter / Ctrl+Enter",
              "On a LinkButton, opens it in a new tab like any link.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One default button per view.",
              why: "Amber is the accent. Two amber buttons means neither is the main action.",
            },
            {
              rule: "Name the button by its verb and object.",
              why: "“Enrol node”, “Save settings”, never “Submit” or “OK”. The toast repeats the verb: “Node enrolled”.",
            },
            {
              rule: "No ellipsis on a label.",
              why: "“Delete pool” opens a confirm, and “Delete pool” inside it does the deed: the same words, no ellipsis.",
            },
            {
              rule: "Destructive only with a confirm.",
              why: "The destructive variant sits in a ConfirmDialog or after a separator in a menu, never as a bare one-click action.",
            },
          ]}
        />
        <DesignRef section="Controls and rows, Components › Buttons and links, Voice and copy" />
      </DocSection>
    </DocPage>
  )
}
