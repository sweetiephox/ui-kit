import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { SettingsCardExample } from "@/components/examples/settings-card"
import { SettingsScreen } from "@/components/examples/settings-screen"
import { DEFAULT_SETTINGS } from "@/lib/demo-backend"

export const metadata: Metadata = { title: "Settings" }

export default function SettingsPattern() {
  return (
    <DocPage
      title="Settings"
      lead="Panel-wide values, grouped by concern and saved together: the cards say what each value does, an aside says what a save will change, and a review dialog shows old → new before anything is written."
    >
      <DocSection
        id="screen"
        title="The screen"
        description={
          <>
            Change a few values: the aside lists them (lg), the save bar at the
            bottom counts them. Discard puts them back and offers Undo; a row’s
            Reset puts its default back. Enter in any field, ⌘S or Review and
            save opens the dialog. Set the webhook to an <code>http://</code>{" "}
            address, or keep history shorter than probes: the server refuses
            with a 422 and the row says why; what no row can show is listed in
            the bar.
          </>
        }
      >
        <Example file="components/examples/settings-screen.tsx">
          <SettingsScreen initial={DEFAULT_SETTINGS} />
        </Example>
        <NextLink href="/demo/settings" label="Open it in the demo panel" />
      </DocSection>

      <DocSection
        id="rows"
        title="Rows, not forms"
        description={
          <>
            Each group is one <code>surface</code> of rows: the label and what
            the value does on the left, the control (its unit an{" "}
            <code>InputGroup</code> addon) and one reserved note line (range and
            default) on the right, with “Reset to 14 days” beside the control
            while the value isn’t the default. Every row’s control starts on the
            same line. Rows lay out by their card’s width (a container query),
            so a narrow card stacks them. A changed row says “changed”; an
            invalid one puts the reason on its note line, range and unit kept
            (“Out of range: 1–60 days · default 14”).
          </>
        }
      >
        <Rules
          items={[
            {
              rule: "One save for the page, reviewed.",
              why: "Settings interact (retention vs history). Showing old → new before the write catches the typo that a per-field save would commit.",
            },
            {
              rule: "Group by what the reader is deciding.",
              why: "Probes, Retention, Alerts. JumpNav links the groups on a long page.",
            },
            {
              rule: "Every row explains its effect.",
              why: "“Shorter finds outages sooner and costs each node a handshake”, not “Probe interval in seconds”.",
            },
            {
              rule: "Units beside the control, never inside the label.",
              why: "The label reads as a sentence; the unit stays next to the number.",
            },
            {
              rule: "The save bar is where every editor’s is.",
              why: "The FormBar at the bottom, at every width: one place to look for Save and its reason, on a phone too.",
            },
            {
              rule: "The guard covers settings too.",
              why: "Leaving with unsaved changes asks first, like any editor.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="card"
        title="A single card with its own save"
        description="For a page with one or two independent concerns (an access token, one retention value), a card per concern with its own Save is enough. Save is enabled only when something changed; Discard puts the saved values back."
      >
        <Example file="components/examples/settings-card.tsx">
          <SettingsCardExample />
        </Example>
        <DesignRef section="Components › Inputs and forms, Spacing and layout" />
      </DocSection>
    </DocPage>
  )
}
