import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { FormBarExample } from "@/components/examples/form-bar"
import { NodeForm } from "@/components/examples/node-form"

export const metadata: Metadata = { title: "Create and edit" }

export default function CreateEditPattern() {
  return (
    <DocPage
      title="Create and edit"
      lead="A form gets a page of its own, never a modal: one column of fieldsets, errors under their fields, a sticky save bar that says why Save is disabled, and a guard that asks before unsaved edits are lost."
    >
      <DocSection
        id="screen"
        title="The form"
        description={
          <>
            The demo’s “Enrol node” form. Submit it empty to see the client’s
            checks. Then enter <code>ams-edge-01</code> as the name or{" "}
            <code>10.20.11.11</code> as the address: those pass the client and
            the server refuses them with a 422, which lands under the field.
          </>
        }
      >
        <Example
          file="components/examples/node-form.tsx"
          className="pb-0 sm:pb-0"
        >
          <NodeForm />
        </Example>
        <NextLink href="/demo/nodes/new" label="Open it in the demo panel" />
      </DocSection>

      <DocSection
        id="errors"
        title="Field errors from the server"
        description={
          <>
            FastAPI’s 422 is an array of <code>{"{ loc, msg }"}</code>.{" "}
            <code>fieldErrors(error, FIELDS)</code> splits it into{" "}
            <code>fields</code> (one message per field you name; a nested{" "}
            <code>tags.0</code> lands on <code>tags</code>) and{" "}
            <code>other</code>: what no field shows, such as a form-level “Edit
            conflict”. Put each field’s under it and focus the first; pass{" "}
            <code>other</code> to the FormBar’s <code>errors</code> (focus its
            status when no field has one). Keep the draft. Anything that isn’t a
            422 is a toast.
          </>
        }
      >
        <Code
          code={`try {
  await demoApi.createNode(input)
  guard.done(\`/demo/nodes/\${input.name}\`)   // the form never stays in history
} catch (error) {
  const { fields, other } = fieldErrors(error, FIELDS)
  if (Object.keys(fields).length || other.length) {
    setServer(fields)
    setOther(other)                       // <FormBar errors={other} …>
    if (Object.keys(fields).length) focusFirst(fields)
    else focusFormBarStatus(form)
  } else toast.add({ title: "Couldn’t enrol the node", description: error.message, type: "error" })
}`}
        />
        <Source file="lib/demo-backend.ts" />
      </DocSection>

      <DocSection
        id="form-bar"
        title="FormBar and the leave guard"
        description={
          <>
            <code>FormBar</code> is the page column’s last child, sticky at the
            bottom at every width. Status left (“2 fields to fix: Name,
            Address.”), then Discard (an edit form: back to the saved values in
            place, with Undo), Cancel (leaves), then the primary, which is
            outline until there is something to save. ⌘S / Ctrl+S presses it.{" "}
            <code>useLeaveGuard(dirty)</code> asks before a link, Back or a
            reload leaves the page, while saving too;{" "}
            <code>guard.done(to)</code> leaves without asking after a save, and
            does nothing once the page has been left.
          </>
        }
      >
        <Example
          file="components/examples/form-bar.tsx"
          className="pb-0 sm:pb-0"
        >
          <FormBarExample />
        </Example>
        <StateList
          items={[
            {
              state: "Pristine",
              what: "“No changes.” Save is outline and, on an edit form, disabled.",
            },
            {
              state: "Dirty",
              what: "“2 unsaved changes.” Save turns primary; the guard is armed.",
            },
            {
              state: "Discarded",
              what: "Saved values back, focus on the status, an Undo toast.",
            },
            {
              state: "Invalid",
              what: "The status names the fields to fix; submit focuses the first.",
            },
            {
              state: "Saving",
              what: "Spinner in Save, “Saving…”. Leaving still asks, saying the save is running; the finished save never pulls you back.",
            },
            {
              state: "Refused",
              what: "422: messages under the fields, the rest listed in the bar. Other errors: a toast, the draft kept.",
            },
            {
              state: "Saved",
              what: "A toast in the past tense (“Node enrolled”), then the record’s page; one Back leaves it.",
            },
          ]}
        />
        <Rules
          items={[
            {
              rule: "Labels above inputs, always visible.",
              why: "A placeholder is not a label. A switch is the one control whose label sits beside it.",
            },
            {
              rule: "Validate on blur and on submit, not per keystroke.",
              why: "An error while someone is still typing is noise.",
            },
            {
              rule: "Hints say what the field is for, never sample data.",
              why: "“The private IPv4 the agent listens on”, not “e.g. 10.0.0.1” in grey.",
            },
            {
              rule: "Name the button by the action.",
              why: "“Enrol node”, “Save node”. The toast repeats the verb in the past tense.",
            },
            {
              rule: "Mark optional fields, not required ones.",
              why: "Most fields are required; “(optional)” after the label is the exception.",
            },
          ]}
        />
        <DesignRef section="Components › Inputs and forms, Voice and copy" />
      </DocSection>
    </DocPage>
  )
}
