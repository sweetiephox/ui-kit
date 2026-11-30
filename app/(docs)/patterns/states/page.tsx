import type { Metadata } from "next"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { ErrorOutputExample } from "@/components/examples/error-output"
import {
  EmptyExample,
  ErrorExample,
  LoadingExample,
  NoMatchesExample,
  SkeletonExample,
} from "@/components/examples/states"
import { PageSkeleton } from "@/components/kit/states"

export const metadata: Metadata = { title: "States" }

export default function StatesPage() {
  return (
    <DocPage
      title="States"
      lead="Every screen has five states besides “full”: first load, refreshing, empty, filtered to nothing, and failed. They are designed before the screen ships, not improvised once something breaks."
    >
      <DocSection
        id="which"
        title="Which state, which component"
        description="One module, components/kit/states.tsx, one name per role."
      >
        <StateList
          items={[
            {
              state: "First load",
              what: (
                <>
                  <code>PageSkeleton</code> in loading.tsx or a Suspense
                  fallback, shaped like the page.
                </>
              ),
            },
            {
              state: "Refreshing",
              what: (
                <>
                  Keep the data; <code>Freshness</code> spins. Never a skeleton
                  again.
                </>
              ),
            },
            {
              state: "A pane loading later",
              what: (
                <>
                  <code>LoadingState</code>: a spinner and a line, inside the
                  pane.
                </>
              ),
            },
            {
              state: "Nothing exists yet",
              what: (
                <>
                  <code>EmptyState</code> with the action that creates the first
                  one.
                </>
              ),
            },
            {
              state: "Filters exclude everything",
              what: (
                <>
                  <code>NoMatches</code> in the table’s empty row (centred, the
                  header hidden); the filter bar’s Clear is the way out.
                </>
              ),
            },
            {
              state: "A request failed",
              what: (
                <>
                  <code>ErrorState</code> with the server’s message and{" "}
                  <code>onRetry</code>, above any stale data.
                </>
              ),
            },
            {
              state: "Raw output",
              what: (
                <>
                  <code>ErrorBlock</code>: a traceback or a failed command,
                  wrapped and copyable.
                </>
              ),
            },
            {
              state: "A route that doesn’t exist",
              what: (
                <>
                  not-found.tsx: an <code>EmptyState</code> whose title is the
                  page’s h1.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="skeletons"
        title="Skeletons with exact heights"
        description={
          <>
            A skeleton earns its place only if the page lands where its bars
            were. <code>PageSkeleton</code> rows are the real 44px rows;{" "}
            <code>rowHeight</code> is the content inside one (<code>h-6</code>{" "}
            one line, <code>h-9</code> two). Pick the variant and the parts the
            page really has: <code>actions</code>, <code>filters</code>,{" "}
            <code>stats</code>, <code>back</code>, <code>rows</code>.
          </>
        }
      >
        <Example file="components/examples/states.tsx">
          <SkeletonExample />
        </Example>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <figure className="grid min-w-0 gap-2">
            <div className="surface p-4">
              <PageSkeleton variant="detail" actions />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                variant=&quot;detail&quot; actions
              </code>
              : back, title, facts strip, a card.
            </figcaption>
          </figure>
          <figure className="grid min-w-0 gap-2">
            <div className="surface p-4">
              <PageSkeleton variant="form" rows={3} />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                variant=&quot;form&quot; rows={"{3}"}
              </code>
              : label and input pairs.
            </figcaption>
          </figure>
          <figure className="grid min-w-0 gap-2 lg:col-span-2">
            <div className="surface p-4">
              <PageSkeleton actions stats filters={false} rows={3} />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                actions stats filters={"{false}"}
              </code>
              : a dashboard’s header and stat strip.
            </figcaption>
          </figure>
        </div>
      </DocSection>

      <DocSection
        id="route-files"
        title="loading.tsx, error.tsx, not-found.tsx"
        description={
          <>
            Every route group has all three, built from the same components, so
            a slow, broken or missing page still looks like the panel. A deeper
            route adds its own loading.tsx when its shape differs (the demo’s
            node page uses the detail variant). error.tsx is where a backend
            outage lands on a server-rendered page: its copy comes from{" "}
            <code>describeError</code> (<code>lib/api.ts</code>), never React’s
            own message, with the digest as a reference for the server log, and
            Retry runs <code>router.refresh()</code> and <code>reset()</code> in
            one transition, so it fetches the page again (<code>reset()</code>{" "}
            alone re-renders the same failure without a request).
          </>
        }
      >
        <Source file="app/demo/(panel)/loading.tsx" />
        <Source file="app/demo/(panel)/error.tsx" />
        <Source file="app/demo/(panel)/nodes/[name]/not-found.tsx" />
      </DocSection>

      <DocSection
        id="empty"
        title="Empty is not no-matches"
        description="Empty: nothing exists, so say what would be here and offer the action that creates it. No matches: things exist, the filters hide them, so say which filters and offer to clear them. Mixing them up tells an operator their fleet is gone."
      >
        {/* Stacked, each at its own height: side by side, the one-line
            empty row would sit at the top of a frame stretched to the
            EmptyState's height. */}
        <Example>
          <EmptyExample />
        </Example>
        <Example file="components/examples/states.tsx">
          <NoMatchesExample />
        </Example>
      </DocSection>

      <DocSection
        id="failed"
        title="Failed, and loading later"
        description="Say what failed, in the server’s words, and offer Retry. If older data exists, keep it below the error and say how old it is. A pane that loads after the page uses LoadingState inside the pane, never a page skeleton."
      >
        <Example>
          <ErrorExample />
        </Example>
        <Example>
          <LoadingExample />
        </Example>
      </DocSection>

      <DocSection
        id="raw"
        title="Raw output"
        description="A traceback or a failed command, as the backend sent it: wrapped, height-capped, copyable. On a detail page for the last error; in a form for a failed dry run."
      >
        <Example file="components/examples/error-output.tsx">
          <ErrorOutputExample />
        </Example>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Errors don’t apologise and aren’t vague.",
              why: "“502 from the controller: upstream timed out”, not “Something went wrong”. ErrorState never renders an empty message.",
            },
            {
              rule: "A backend 401 or 403 is an error like any other.",
              why: "There is no session to renew: the proxy’s mTLS already decided who gets in. A 401 means the panel’s BACKEND_TOKEN is wrong, so say that.",
            },
            {
              rule: "A failed confirm keeps the dialog open.",
              why: "ConfirmDialog shows the server’s message inside it, so the operator can retry or cancel without losing context.",
            },
            {
              rule: "Stale data stays, marked stale.",
              why: "An error above the last good answer beats an empty page: the operator still sees the fleet, and knows it is old. Freshness says “update failed · 2m old” when its refresh failed.",
            },
            {
              rule: "An outage reads as an outage, not a crash.",
              why: "“Couldn’t get data from the backend. The panel is fine: retry, or check the backend.” A framework’s message (“Minified React error #441”) is never shown; the digest is, as a reference.",
            },
          ]}
        />
        <DesignRef section="States" />
      </DocSection>
    </DocPage>
  )
}
