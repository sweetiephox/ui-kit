"use client"

import { useState } from "react"

import { FormBar } from "@/components/kit/form-bar"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

/**
 * An editor: a `<form>` that the save bar ends (Enter and ⌘S submit), the
 * guard asks before leaving.
 */
export function FormBarExample() {
  const [saved, setSaved] = useState("Quarterly report")
  const [title, setTitle] = useState(saved)
  const dirty = title !== saved
  const guard = useLeaveGuard(dirty)
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (dirty) setSaved(title)
      }}
    >
      <Field className="max-w-md">
        <FieldLabel htmlFor="report-title">Title</FieldLabel>
        <Input
          id="report-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <FormBar status={dirty ? "1 unsaved change" : "No changes"}>
        <Button
          type="button"
          variant="outline"
          onClick={() => guard.leave("/")}
        >
          Cancel
        </Button>
        {/* Primary only while there is something to save. */}
        <Button
          type="submit"
          variant={dirty ? "default" : "outline"}
          disabled={!dirty}
        >
          Save
        </Button>
      </FormBar>
      <LeaveGuardDialog guard={guard} />
    </form>
  )
}
