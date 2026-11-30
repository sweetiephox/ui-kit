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
import { CappedListExample } from "@/components/examples/capped-list"
import { DisclosureExample } from "@/components/examples/disclosure"
import { OverflowListExample } from "@/components/examples/overflow-list"

export const metadata: Metadata = { title: "Lists" }

export default function ListsPage() {
  return (
    <DocPage
      title="Lists"
      lead="No list grows without bound. Each one picks a way to stop: fold a row of chips, cap a list at a few items, scroll inside a frame, or collapse a block behind a disclosure."
    >
      <DocSection id="when" title="Which one">
        <UseWhen
          use={[
            <>
              Chips or tags that may run long (a record’s tags, a node’s peers):{" "}
              <code>OverflowList</code>.
            </>,
            <>
              A short list on a detail page or a card: <code>CappedList</code>{" "}
              (“Show all N”).
            </>,
            <>
              A list inside a fixed frame (an aside, a popover, a sheet):{" "}
              <code>FadeScroll</code>.
            </>,
            <>
              Detail most readers skip (healthy checks, raw JSON):{" "}
              <code>Disclosure</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Hundreds of records the server pages.",
              instead: "ListTable with a Pager",
              href: "/components/tables#list-table",
            },
            {
              when: "Ten thousand rows in one scroll.",
              instead: "VirtualTable",
              href: "/components/tables#virtual",
            },
            {
              when: "Sections of a page.",
              instead: "Section and JumpNav",
              href: "/components/navigation#jump-nav",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="overflow-list"
        title="OverflowList"
        description={
          <>
            Measures its items and folds whatever doesn’t fit in{" "}
            <code>lines</code> (2, or 1 in a table cell) into “+N more”, which
            opens the rest in a popover, with a search past{" "}
            <code>searchAt</code> items. <code>max</code> caps it as well; it
            never folds just one item.
          </>
        }
      >
        <Example file="components/examples/overflow-list.tsx">
          <OverflowListExample />
        </Example>
      </DocSection>

      <DocSection
        id="capped-list"
        title="CappedList and FadeScroll"
        description={
          <>
            <code>CappedList</code> shows the first <code>cap</code> items, then
            an outline “Show all N alerts” that toggles to “Show fewer” (with
            cap + 1 items all show). <code>useCapped</code> and{" "}
            <code>ShowAllButton</code> are the parts, for a list you lay out
            yourself. <code>FadeScroll</code> needs a <code>max-h-*</code>; it
            fades the edge where more is hidden and is focusable and named, so a
            keyboard can scroll it.
          </>
        }
      >
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection
        id="disclosure"
        title="Disclosure"
        description={
          <>
            A full-width h-8 bordered row with a chevron that turns when open,
            so it reads as a control. Native <code>details</code>: works without
            JS and announces its state. <code>meta</code> adds muted bits after
            the summary; <code>DISCLOSURE_ROW</code> gives a Collapsible trigger
            the same look.
          </>
        }
      >
        <Example file="components/examples/disclosure.tsx">
          <DisclosureExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Empty",
              what: (
                <>
                  OverflowList takes <code>empty</code> (“No tags”). A capped
                  list with nothing says so in one muted line.
                </>
              ),
            },
            {
              state: "Everything fits",
              what: (
                <>
                  No “+N more” and no Show all button: the controls appear only
                  when something is hidden.
                </>
              ),
            },
            {
              state: "Expanded",
              what: (
                <>
                  ShowAllButton carries <code>aria-expanded</code> and{" "}
                  <code>aria-controls</code> pointing at the list.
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
              "Enter / Space",
              "Opens “+N more”, toggles Show all, opens a Disclosure.",
            ],
            ["Tab", "Reaches a FadeScroll; ↑ and ↓ then scroll it."],
            ["Esc", "Closes the “+N more” popover."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One scroller per band.",
              why: "A page never stacks two scrolling boxes side by side; a FadeScroll lives only in a fixed frame.",
            },
            {
              rule: "Say how many are hidden.",
              why: "“+12 more”, “Show all 40 alerts”: the count tells the reader whether to bother.",
            },
            {
              rule: "Never fold a single item.",
              why: "A “+1 more” button takes the space the item would.",
            },
          ]}
        />
        <DesignRef section="Components › Lists, Spacing and layout › Scale" />
      </DocSection>
    </DocPage>
  )
}
