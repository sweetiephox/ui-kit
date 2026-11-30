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
import { Source } from "@/components/docs/code"
import { DemoBell } from "@/components/examples/demo-bell"
import { AlertsExample } from "@/components/examples/alerts"
import { FreshnessExample } from "@/components/examples/freshness"
import { JobProgressExample } from "@/components/examples/job-progress"
import { NotificationsBellExample } from "@/components/examples/notifications-bell"
import { StatusChipExample } from "@/components/examples/status-chip"
import { ToastsExample } from "@/components/examples/toasts"
import { UndoToastExample } from "@/components/examples/undo-toast"

export const metadata: Metadata = { title: "Feedback" }

export default function FeedbackPage() {
  return (
    <DocPage
      title="Feedback"
      lead="How the panel answers: a toast for the result of an action, an alert for a condition that persists, Freshness for how old the figures are, JobProgress for work that outlasts a request, and two header widgets for shell-wide state."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The result of something the reader just did: a toast (with Undo
              after a delete).
            </>,
            <>
              A condition that holds while it is true (stale data, an outage
              upstream): <code>Alert</code>.
            </>,
            <>
              Every polled screen: <code>Freshness</code> in the header.
            </>,
            <>
              A 202 job the page follows: <code>JobProgress</code> with{" "}
              <code>useJob</code>.
            </>,
            <>
              Shell-wide state with details (sync, health):{" "}
              <code>StatusChip</code>; changes since last look:{" "}
              <code>NotificationsBell</code>.
            </>,
          ]}
          avoid={[
            {
              when: "A page that failed to load.",
              instead: "ErrorState",
              href: "/patterns/states",
            },
            {
              when: "A field the server refused.",
              instead: "the field’s own error",
              href: "/patterns/create-edit",
            },
            {
              when: "A list with nothing in it.",
              instead: "EmptyState or NoMatches",
              href: "/patterns/states",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="toasts"
        title="Toasts"
        description={
          <>
            Base UI’s toast manager, mounted once in the root layout; call{" "}
            <code>toast.add({"{ title, description, type }"})</code> from
            anywhere. Title in the past tense, the object in the description, no
            links. Toasts lift above a FormBar and a BulkBar on their own.
          </>
        }
      >
        <Example file="components/examples/toasts.tsx">
          <ToastsExample />
        </Example>
      </DocSection>

      <DocSection
        id="undo-toast"
        title="toastUndo"
        description="After a delete, an Undo button in the toast for six seconds. Its onUndo restores exactly what that action removed, never “the last change”: the toast outlives later edits."
      >
        <Example file="components/examples/undo-toast.tsx">
          <UndoToastExample />
        </Example>
      </DocSection>

      <DocSection
        id="alerts"
        title="Alert, Spinner, Progress, Skeleton"
        description="Alerts are for conditions that persist on a page; destructive uses the danger tone like ErrorState. One-off results go in a toast."
      >
        <Example file="components/examples/alerts.tsx">
          <AlertsExample />
        </Example>
      </DocSection>

      <DocSection
        id="freshness"
        title="Freshness"
        description={
          <>
            “updated 12s ago” and a refresh button. It ticks on its own and
            turns orange after <code>staleAfter</code> (60 s), so a frozen
            screen can’t pass for a live one. Pair it with <code>usePoll</code>:{" "}
            <code>updatedAt</code>, <code>loading</code>, <code>reload</code>.
          </>
        }
      >
        <Example file="components/examples/freshness.tsx">
          <FreshnessExample />
        </Example>
      </DocSection>

      <DocSection
        id="job-progress"
        title="JobProgress"
        description={
          <>
            The 202 pattern: the backend answers with a job, <code>useJob</code>{" "}
            polls it, JobProgress shows queued, a bar while it runs, then done
            with the job’s summary or failed with its reason. A live region
            announces the state changes, not every percent. The jobs screen in
            the demo runs a real one.
          </>
        }
      >
        <Example file="components/examples/job-progress.tsx">
          <JobProgressExample />
        </Example>
      </DocSection>

      <DocSection
        id="status-chip"
        title="StatusChip"
        description="A header chip: a dot in the state’s tone, one word, an optional detail from sm, and a popover with details and actions. Outline with a chevron, because it opens something."
      >
        <Example file="components/examples/status-chip.tsx">
          <StatusChipExample />
        </Example>
      </DocSection>

      <DocSection
        id="notifications-bell"
        title="NotificationsBell"
        description="Props-driven: the caller owns fetching and read state. Unread items are marked; each can carry a detail line (body) and an Open button to where the change is. A backend that can only mark read passes markUnread={false}."
      >
        <Example file="components/examples/notifications-bell.tsx">
          <NotificationsBellExample />
        </Example>
        <p className="text-sm text-muted-foreground">
          Wired to a backend: the demo’s bell polls GET /notifications every 15
          s and on open, marks read with POST /notifications/read (shown read at
          once, rolled back on failure), and opens each node. Live below,
          against the demo’s mock backend.
        </p>
        <Example file="components/examples/demo-bell.tsx">
          <DemoBell />
        </Example>
        <p className="text-sm text-muted-foreground">
          A live sidebar count works the same way: a small client leaf polls the
          count that needs action and renders the NavItem badge and its words,
          and the list it opens reproduces it (attention=1).
        </p>
        <Source file="components/examples/attention-badge.tsx" />
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Loading",
              what: (
                <>
                  Freshness says “loading…” until the first answer; its icon
                  spins during a refresh while the data stays on screen.
                </>
              ),
            },
            {
              state: "Stale",
              what: (
                <>
                  Freshness turns orange past <code>staleAfter</code>. Keep the
                  old figures; never blank them.
                </>
              ),
            },
            {
              state: "Failed job",
              what: (
                <>
                  JobProgress turns to the danger tint with the backend’s
                  reason. Five failed polls in a row count as lost.
                </>
              ),
            },
            {
              state: "Waiting job",
              what: (
                <>
                  A job with <code>waiting</code> shows that text instead of the
                  bar, and <code>useJob</code> polls slowly.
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
              "Reaches a toast’s action (Undo) and close buttons, the Freshness refresh, and the chip and bell triggers.",
            ],
            ["Esc", "Closes the StatusChip and NotificationsBell popovers."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Errors don’t apologise and aren’t vague.",
              why: "“502 from the controller: upstream timed out”, not “Something went wrong”.",
            },
            {
              rule: "Toast titles are the past tense.",
              why: "“Node drained”, “Settings saved”. The object goes in the description.",
            },
            {
              rule: "Long work is a job, not a long request.",
              why: "Anything that can outlast a proxy timeout answers 202 and is followed by polling.",
            },
            {
              rule: "A backend 401 is an error like any other.",
              why: "There is no session to renew: the proxy’s mTLS already decided who gets in.",
            },
          ]}
        />
        <DesignRef section="Components › Feedback, States, Voice and copy" />
      </DocSection>
    </DocPage>
  )
}
