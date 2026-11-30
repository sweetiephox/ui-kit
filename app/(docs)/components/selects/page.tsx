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
import { DateFieldExample } from "@/components/examples/date-field"
import { MultiSelectExample } from "@/components/examples/multi-select"
import { SearchSelectExample } from "@/components/examples/search-select"
import { SelectFieldExample } from "@/components/examples/select-field"

export const metadata: Metadata = { title: "Selects and pickers" }

export default function SelectsPage() {
  return (
    <DocPage
      title="Selects and pickers"
      lead="One dropdown family on Base UI: the same trigger height, popup surface, item rows and keyboard everywhere. No native select, datalist or OS date picker anywhere; the lint refuses them."
    >
      <DocSection id="when" title="Which one">
        <UseWhen
          use={[
            <>
              One value from up to 15: <code>SelectField</code>.
            </>,
            <>
              One value from more than 15: <code>SearchSelect</code> (a search
              box over the list).
            </>,
            <>
              A filter in a FilterBar, one or several values, with facet counts:{" "}
              <code>MultiSelect</code>.
            </>,
            <>
              A UTC day, or a day and a time: <code>DateField</code> /{" "}
              <code>DateTimeField</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Two to four options that should all be visible.",
              instead: "RadioGroup",
              href: "/components/inputs#form-controls",
            },
            {
              when: "Switching a view or a time range.",
              instead: "Segmented",
              href: "/components/navigation#tabs",
            },
            {
              when: "A state filter whose counts summarise the list.",
              instead: "FilterChips",
              href: "/components/tables#filter-bar",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="select-field"
        title="SelectField"
        description={
          <>
            <code>value: null</code> shows the placeholder. Options take a muted{" "}
            <code>hint</code> at the end, <code>disabled</code> and a{" "}
            <code>separator</code> above. <code>size=&quot;sm&quot;</code> (h-7)
            in dense rows and popovers, <code>mono</code> for versions and keys.
            The popup opens below the trigger at its width.
          </>
        }
      >
        <Example file="components/examples/select-field.tsx">
          <SelectFieldExample />
        </Example>
      </DocSection>

      <DocSection
        id="search-select"
        title="SearchSelect"
        description="Same trigger; the popup has a search box on top and the options in a bounded scroller. Options can carry a muted detail line."
      >
        <Example file="components/examples/search-select.tsx">
          <SearchSelectExample />
        </Example>
      </DocSection>

      <DocSection
        id="multi-select"
        title="MultiSelect"
        description={
          <>
            A filter facet: an empty value means “any”, <code>multiple</code>{" "}
            picks several (“EU West, US East”), and each option shows its count.
            A count of 0 disables the option, so a dead filter can’t be picked.
            Past <code>searchAt</code> options it grows a search box.
          </>
        }
      >
        <Example file="components/examples/multi-select.tsx">
          <MultiSelectExample />
        </Example>
      </DocSection>

      <DocSection
        id="date-field"
        title="DateField and DateTimeField"
        description={
          <>
            An outline trigger showing “18 Nov 2026” that opens the shared
            Calendar in a popover. Values are UTC strings (
            <code>YYYY-MM-DD</code>, <code>YYYY-MM-DDTHH:mm</code>);{" "}
            <code>&quot;&quot;</code> is none. Pass <code>today</code> from the
            server’s clock, not the browser’s.
          </>
        }
      >
        <Example file="components/examples/date-field.tsx">
          <DateFieldExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Nothing picked",
              what: (
                <>The placeholder in muted text: “Pick a region”, “Any role”.</>
              ),
            },
            {
              state: "Invalid",
              what: (
                <>
                  Pass <code>aria-invalid</code>; the trigger gets the red ring
                  and the FieldError under it names the fix.
                </>
              ),
            },
            {
              state: "Disabled",
              what: (
                <>
                  The whole trigger is muted. Disabled options stay listed so
                  the reader sees what exists.
                </>
              ),
            },
            {
              state: "No matches",
              what: (
                <>
                  SearchSelect and a long MultiSelect say so inside the popup
                  instead of showing an empty list.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            ["Enter / Space / ↓", "Opens the popup from the focused trigger."],
            ["↑ / ↓", "Moves between options; type a letter to jump."],
            [
              "Enter",
              "Picks the option (in a multiple MultiSelect, toggles it).",
            ],
            ["Esc", "Closes the popup and returns focus to the trigger."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Name a popup trigger with aria-labelledby.",
              why: "Point it at the FieldLabel’s id. With htmlFor a click on the label would open the popup.",
            },
            {
              rule: "A pick from many is a search, never a long list.",
              why: "Past 15 options use SearchSelect, or MultiSelect’s built-in search.",
            },
            {
              rule: "Dates are UTC days, printed unambiguously.",
              why: "“5 Dec 2026”, never the 05/12 an OS date input shows.",
            },
          ]}
        />
        <DesignRef section="Controls and rows › Dropdowns, Components › Selects and pickers" />
      </DocSection>
    </DocPage>
  )
}
