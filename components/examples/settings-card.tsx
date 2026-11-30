"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"

const SAVED = { keepDays: "30", ceiling: "40", alerts: true }

/**
 * A settings page is a stack of these: one card per concern, its own Save,
 * enabled only when something changed. Validation shows under the field;
 * the server’s rejection goes to a toast.
 */
export function SettingsCardExample() {
  const [saved, setSaved] = useState(SAVED)
  const [draft, setDraft] = useState(SAVED)
  const [busy, setBusy] = useState(false)

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const keepDays = Number(draft.keepDays)
  const keepError =
    !Number.isInteger(keepDays) || keepDays < 1 || keepDays > 365
      ? "Between 1 and 365 days."
      : null
  const ceiling = Number(draft.ceiling)
  const ceilingError =
    !Number.isInteger(ceiling) || ceiling < 1 || ceiling > 200
      ? "Between 1 and 200."
      : null
  const invalid = Boolean(keepError || ceilingError)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (invalid) return
    setBusy(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    setSaved(draft)
    setBusy(false)
    toast.add({ title: "Retention saved", type: "success" })
  }

  return (
    <Card className="max-w-3xl">
      <form onSubmit={save} noValidate className="contents">
        <CardHeader>
          <CardTitle>Retention</CardTitle>
          <CardDescription>
            How long run history is kept, and when the panel alerts.
          </CardDescription>
        </CardHeader>
        {/* The settings row shape: label and help left, control and its
            note line right, stacked when the card is narrow. */}
        <CardContent className="@container divide-y border-t px-0">
          <SettingRow
            id="keep-days"
            label="Keep runs for"
            help="Older runs are pruned nightly."
            note="1–365 days · default 30"
            error={keepError}
          >
            <InputGroup className="w-36">
              <InputGroupInput
                id="keep-days"
                inputMode="numeric"
                className="tabular-nums"
                value={draft.keepDays}
                aria-invalid={keepError ? true : undefined}
                aria-describedby="keep-days-help keep-days-note"
                onChange={(event) =>
                  setDraft({ ...draft, keepDays: event.target.value })
                }
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>days</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </SettingRow>
          <SettingRow
            id="ceiling"
            label="Headless concurrency ceiling"
            help="Browsers running at once across all workers."
            note="1–200 · default 40"
            error={ceilingError}
          >
            <InputGroup className="w-36">
              <InputGroupInput
                id="ceiling"
                inputMode="numeric"
                className="tabular-nums"
                value={draft.ceiling}
                aria-invalid={ceilingError ? true : undefined}
                aria-describedby="ceiling-help ceiling-note"
                onChange={(event) =>
                  setDraft({ ...draft, ceiling: event.target.value })
                }
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>browsers</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </SettingRow>
          <SettingRow
            id="alerts"
            label="Failure alerts"
            help="A message to Telegram when a run fails."
            note="Default on."
          >
            <Switch
              id="alerts"
              checked={draft.alerts}
              // A Base UI switch is a span with role="switch": `htmlFor` can't
              // name it, so it points at its label.
              aria-labelledby="alerts-label"
              aria-describedby="alerts-help alerts-note"
              onCheckedChange={(checked) =>
                setDraft({ ...draft, alerts: checked })
              }
            />
          </SettingRow>
        </CardContent>
        <CardFooter className="justify-end gap-2 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || busy}
            onClick={() => setDraft(saved)}
          >
            Discard
          </Button>
          {/* Primary only while there is something to save (DESIGN.md §6). */}
          <Button
            type="submit"
            variant={dirty ? "default" : "outline"}
            disabled={!dirty || busy || invalid}
          >
            {busy ? <Spinner data-icon="inline-start" /> : null}
            Save retention
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

/** One settings row (patterns/settings › Rows, not forms). */
function SettingRow({
  id,
  label,
  help,
  note,
  error,
  children,
}: {
  id: string
  label: string
  help: string
  /** Range and default; the error replaces it. */
  note: string
  error?: string | null
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2 px-4 py-3 @lg:grid-cols-[minmax(0,1fr)_20rem] @lg:items-start @lg:gap-6">
      <div className="grid gap-0.5">
        <label id={`${id}-label`} htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p id={`${id}-help`} className="text-xs text-muted-foreground">
          {help}
        </p>
      </div>
      <div className="grid justify-items-start gap-1">
        {children}
        <p
          id={`${id}-note`}
          aria-live="polite"
          className={cn(
            "min-h-4 text-xs leading-4 tabular-nums",
            error ? "text-danger-fg" : "text-muted-foreground"
          )}
        >
          {error ?? note}
        </p>
      </div>
    </div>
  )
}
