"use client"

import { useRef, useState } from "react"
import { RotateCcwIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { FormBar, focusFormBarStatus } from "@/components/kit/form-bar"
import { JumpNav } from "@/components/kit/jump-nav"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { PageHeader } from "@/components/kit/page-header"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { ApiError, fieldErrors } from "@/lib/api"
import { demoApi, type PanelSettings } from "@/lib/demo-api"
import { num, plural } from "@/lib/format"
import { cn } from "@/lib/utils"

type Key = Exclude<keyof PanelSettings, "revision">

type Spec = {
  key: Key
  label: string
  help: string
  unit?: string
  min?: number
  max?: number
  /** The value a fresh panel starts with, shown on the note line. */
  def?: number | boolean
  kind: "number" | "text" | "switch"
}

const GROUPS: {
  id: string
  title: string
  description: string
  specs: Spec[]
}[] = [
  {
    id: "probes",
    title: "Probes",
    description:
      "How often each node is checked, and when it counts as slow or down.",
    specs: [
      {
        key: "probeIntervalSec",
        label: "Probe every",
        help: "Shorter finds outages sooner and costs each node a handshake.",
        unit: "s",
        min: 60,
        max: 3600,
        def: 600,
        kind: "number",
      },
      {
        key: "slowAfterMs",
        label: "Slow after",
        help: "A handshake slower than this marks the probe slow.",
        unit: "ms",
        min: 20,
        max: 2000,
        def: 120,
        kind: "number",
      },
      {
        key: "downAfterFailures",
        label: "Down after",
        help: "Failed probes in a row before a node is down.",
        unit: "probes",
        min: 1,
        max: 10,
        def: 3,
        kind: "number",
      },
    ],
  },
  {
    id: "retention",
    title: "Retention",
    description: "What the panel keeps. Older rows go at the nightly prune.",
    specs: [
      {
        key: "keepProbesDays",
        label: "Keep probes",
        help: "The detail page’s strip shows the last six hours either way.",
        unit: "days",
        min: 1,
        max: 365,
        def: 30,
        kind: "number",
      },
      {
        key: "keepEventsDays",
        label: "Keep history",
        help: "Changes to nodes. At least as long as probes.",
        unit: "days",
        min: 30,
        max: 3650,
        def: 365,
        kind: "number",
      },
    ],
  },
  {
    id: "alerts",
    title: "Alerts",
    description: "Where the panel reports a node that goes down.",
    specs: [
      {
        key: "alertWebhook",
        label: "Webhook",
        help: "Receives a JSON post per alert.",
        kind: "text",
      },
      {
        key: "alertOnDegraded",
        label: "Alert on degraded",
        help: "Off: only down nodes alert.",
        def: false,
        kind: "switch",
      },
      {
        key: "autoDrain",
        label: "Drain down nodes",
        help: "Moves sessions off a node the moment it is down.",
        def: true,
        kind: "switch",
      },
      {
        key: "certWarnDays",
        label: "Warn before expiry",
        help: "Certificates closer than this are listed on the overview.",
        unit: "days",
        min: 1,
        max: 60,
        def: 14,
        kind: "number",
      },
    ],
  },
]

const SPECS = GROUPS.flatMap((group) => group.specs)
const LABEL = Object.fromEntries(SPECS.map((s) => [s.key, s.label])) as Record<
  Key,
  string
>

type Draft = Record<Key, string | boolean>

const toDraft = (settings: PanelSettings): Draft =>
  Object.fromEntries(
    SPECS.map((s) => [
      s.key,
      typeof settings[s.key] === "boolean"
        ? settings[s.key]
        : String(settings[s.key]),
    ])
  ) as Draft

/** The save's body: every value, and the revision they were read at. */
function fromDraft(draft: Draft, revision: number): PanelSettings {
  return {
    ...(Object.fromEntries(
      SPECS.map((s) => [
        s.key,
        s.kind === "number" ? Number(draft[s.key]) : draft[s.key],
      ])
    ) as Omit<PanelSettings, "revision">),
    revision,
  }
}

/** The server's webhook rule (lib/demo-backend.ts webhookProblem), checked as you type. */
function webhookError(value: string): string | null {
  if (!value) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return "A full address, such as https:// and a host name."
  }
  if (url.protocol !== "https:") return "The webhook must use https://."
  if (!url.hostname) return "The address needs a host name after https://."
  return null
}

/** "1–60 days": the range with its unit, in errors and on the note line. */
const rangeOf = (spec: Spec) =>
  `${num(spec.min)}–${num(spec.max)}${spec.unit ? ` ${spec.unit}` : ""}`

function localError(spec: Spec, value: string | boolean): string | null {
  if (spec.kind === "text") return webhookError(String(value))
  if (spec.kind !== "number") return null
  const n = Number(value)
  if (value === "" || !Number.isInteger(n))
    return `A whole number, ${rangeOf(spec)} · default ${num(Number(spec.def))}`
  if (n < spec.min! || n > spec.max!)
    return `Out of range: ${rangeOf(spec)} · default ${num(Number(spec.def))}`
  return null
}

/** The default as the draft holds it, or null when the setting has none. */
const defaultOf = (spec: Spec): string | boolean | null =>
  spec.def === undefined
    ? null
    : typeof spec.def === "boolean"
      ? spec.def
      : String(spec.def)

/**
 * Focus after the review dialog has closed (it returns focus to its opener
 * as it goes): the first invalid row, else the save bar's status.
 */
function focusAfterDialog(target: () => HTMLElement | null) {
  let tries = 0
  const tick = () => {
    if (
      document.querySelector("[data-slot=alert-dialog-content]") &&
      ++tries < 60
    )
      return void requestAnimationFrame(tick)
    const el = target()
    if (!el) return focusFormBarStatus()
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: "center" })
  }
  requestAnimationFrame(tick)
}

const shown = (spec: Spec, value: string | boolean) =>
  typeof value === "boolean"
    ? value
      ? "on"
      : "off"
    : spec.unit
      ? `${value} ${spec.unit}`
      : value || "—"

/**
 * The settings page (patterns/settings): grouped cards of rows (label and
 * help left, control and its reset right; stacked in a narrow card), one
 * `<form>` saved together through the FormBar at the bottom (as every
 * editor; Enter or ⌘S opens the review), an aside on lg listing what will
 * change, a review dialog that lists old → new, and the leave guard.
 * Discard offers Undo until the next edit. The server's 422 lands on its
 * row, the rest in the bar: try a webhook on http://.
 *
 * A save carries the revision the page read: the server applies only what
 * this page changed, and refuses (409) an edit to a setting someone else
 * changed meanwhile. Then the page takes the latest values, keeps your
 * edits on top, and says what moved, for a second review.
 */
export function SettingsScreen({ initial }: { initial: PanelSettings }) {
  const [saved, setSaved] = useState(() => toDraft(initial))
  const [revision, setRevision] = useState(initial.revision)
  const [draft, setDraft] = useState(saved)
  /** The open Undo toast of the last Discard, closed by the next edit. */
  const undoToast = useRef<string | null>(null)
  const [server, setServer] = useState<Partial<Record<Key, string>>>({})
  /** Server messages no row shows (FormBar errors). */
  const [other, setOther] = useState<string[]>([])
  const [reviewing, setReviewing] = useState(false)

  const changed = SPECS.filter((s) => draft[s.key] !== saved[s.key])
  const errors = Object.fromEntries(
    SPECS.flatMap((s) => {
      const error = server[s.key] ?? localError(s, draft[s.key])
      return error ? [[s.key, error]] : []
    })
  ) as Partial<Record<Key, string>>
  const invalid = Object.keys(errors).length
  const dirty = changed.length > 0
  const guard = useLeaveGuard(dirty)

  const status = invalid
    ? `${plural(invalid, "value")} to fix before saving.`
    : dirty
      ? `${plural(changed.length, "unsaved change")}.`
      : "Everything is saved."

  function closeUndo() {
    if (undoToast.current) toast.close(undoToast.current)
    undoToast.current = null
  }

  function set(key: Key, value: string | boolean) {
    // A newer edit: Undo would overwrite it with the discarded draft.
    closeUndo()
    setDraft((d) => ({ ...d, [key]: value }))
    setServer(({ [key]: _old, ...rest }) => (void _old, rest))
    setOther([])
  }

  const firstInvalid = (keys: Partial<Record<Key, string>>) => {
    const first = SPECS.find((s) => keys[s.key])
    return first ? document.getElementById(`setting-${first.key}`) : null
  }

  /** Enter in any field, ⌘S, or the button: the review, once it can save. */
  function review(event: React.FormEvent) {
    event.preventDefault()
    if (!dirty) return
    if (invalid) {
      const el = firstInvalid(errors)
      // Centred, so the sticky save bar never covers it.
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: "center" })
      return
    }
    setReviewing(true)
  }

  function discard(event: React.MouseEvent) {
    const edits = draft
    // The draft Discard leaves: Undo applies only while it is still there.
    const baseline = saved
    closeUndo()
    setDraft(baseline)
    setServer({})
    setOther([])
    // Discard disables itself: focus goes to the status line (§12).
    focusFormBarStatus(event.currentTarget)
    undoToast.current = toastUndo({
      title: "Changes discarded",
      description: changed.map((s) => s.label).join(", "),
      onUndo: () => {
        undoToast.current = null
        setDraft((current) => (current === baseline ? edits : current))
      },
    })
  }

  /**
   * Someone else saved first (409): take the latest values as the baseline,
   * keep this page's edits on top, and say which settings moved.
   */
  async function rebase(conflict: ApiError) {
    let latest: PanelSettings
    try {
      latest = await demoApi.settings()
    } catch {
      throw conflict
    }
    const next = toDraft(latest)
    const moved = SPECS.filter((s) => next[s.key] !== saved[s.key])
    setSaved(next)
    setRevision(latest.revision)
    setDraft(
      (d) =>
        Object.fromEntries(
          SPECS.map((s) => [
            s.key,
            d[s.key] !== saved[s.key] ? d[s.key] : next[s.key],
          ])
        ) as Draft
    )
    setOther([
      moved.length
        ? `Someone else saved settings meanwhile: ${moved
            .map((s) => `${s.label} is now ${shown(s, next[s.key])}`)
            .join(", ")}. Your changes are kept on top: review them again.`
        : conflict.message,
    ])
    focusAfterDialog(() => null)
  }

  async function save() {
    try {
      const result = await demoApi.saveSettings(fromDraft(draft, revision))
      // The server's record: this save plus anything others saved meanwhile.
      const now = toDraft(result)
      setSaved(now)
      setDraft(now)
      setRevision(result.revision)
      toast.add({
        title: "Settings saved",
        description: changed.map((s) => s.label).join(", "),
        type: "success",
      })
      focusAfterDialog(() => null)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        return rebase(error)
      const { fields, other } = fieldErrors(
        error,
        SPECS.map((s) => s.key)
      )
      if (Object.keys(fields).length || other.length) {
        setServer(fields)
        setOther(other)
        // Close the review: the rows (and the bar) now say what to fix.
        focusAfterDialog(() => firstInvalid(fields))
        return
      }
      // Anything else stays in the dialog (ConfirmDialog shows the message).
      throw error
    }
  }

  return (
    <form onSubmit={review} noValidate className="grid min-w-0 gap-6">
      <PageHeader
        title="Settings"
        description="Probing, retention and alerts for the whole fleet. Saved together."
      />
      <JumpNav
        label="Groups of settings"
        items={GROUPS.map((g) => ({ id: g.id, title: g.title }))}
      />

      <MainAside
        width="sm"
        label="Changes"
        aside={
          // lg: what a save will change, beside the cards (the bar below
          // has the status and the buttons at every width).
          <Card className="max-lg:hidden">
            <CardHeader>
              <CardTitle>Changes</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              {changed.length ? (
                <ChangeLines specs={changed} from={saved} to={draft} />
              ) : (
                <p className="text-muted-foreground">Nothing changed yet.</p>
              )}
            </CardContent>
          </Card>
        }
      >
        {GROUPS.map((group) => (
          <section
            key={group.id}
            id={group.id}
            aria-labelledby={`${group.id}-title`}
            className="grid scroll-mt-6 gap-3"
          >
            <div className="grid gap-0.5">
              <h2 id={`${group.id}-title`} className="text-base font-semibold">
                {group.title}
              </h2>
              <p className="text-sm text-muted-foreground">
                {group.description}
              </p>
            </div>
            <div className="@container divide-y surface">
              {group.specs.map((spec) => (
                <SettingRow
                  key={spec.key}
                  spec={spec}
                  value={draft[spec.key]}
                  error={errors[spec.key]}
                  changed={draft[spec.key] !== saved[spec.key]}
                  onChange={(value) => set(spec.key, value)}
                />
              ))}
            </div>
          </section>
        ))}
      </MainAside>

      <FormBar status={status} errors={other}>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty}
          onClick={discard}
        >
          Discard
        </Button>
        <Button
          type="submit"
          variant={dirty ? "default" : "outline"}
          disabled={!dirty}
        >
          Review and save
        </Button>
      </FormBar>

      <ConfirmDialog
        open={reviewing}
        onOpenChange={setReviewing}
        destructive={false}
        className="data-[size=default]:sm:max-w-md"
        title="Save settings?"
        description={<ChangeLines specs={changed} from={saved} to={draft} />}
        action="Save settings"
        onConfirm={save}
      />
      <LeaveGuardDialog guard={guard} />
    </form>
  )
}

/** One changed value per line: label left, "old → new" right. */
function ChangeLines({
  specs,
  from,
  to,
}: {
  specs: Spec[]
  from: Draft
  to: Draft
}) {
  return (
    <span className="grid gap-1.5">
      {specs.map((spec) => (
        <span
          key={spec.key}
          className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"
        >
          <span className="text-muted-foreground">{LABEL[spec.key]}</span>
          <span className="ml-auto min-w-0 text-right break-words tabular-nums">
            {shown(spec, from[spec.key])} →{" "}
            <span className="font-medium text-foreground">
              {shown(spec, to[spec.key])}
            </span>
          </span>
        </span>
      ))}
    </span>
  )
}

/** The reserved note line: the range and the default ("60–3,600 s · default 600"). */
function noteOf(spec: Spec): string {
  if (typeof spec.def === "boolean")
    return `Default ${spec.def ? "on" : "off"}.`
  if (spec.kind === "number")
    return `${rangeOf(spec)} · default ${num(Number(spec.def))}`
  return "An https:// address."
}

function SettingRow({
  spec,
  value,
  error,
  changed,
  onChange,
}: {
  spec: Spec
  value: string | boolean
  error?: string
  changed: boolean
  onChange: (value: string | boolean) => void
}) {
  const id = `setting-${spec.key}`
  const hintId = `${id}-hint`
  const noteId = `${id}-note`
  const describedBy = `${hintId} ${noteId}`
  const def = defaultOf(spec)
  return (
    // One right column for every row of the card (20rem from @lg), so the
    // controls start on one line; the note line is always rendered.
    <div className="grid gap-2 px-4 py-3 @lg:grid-cols-[minmax(0,1fr)_20rem] @lg:items-start @lg:gap-6">
      <div className="grid gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {spec.label}
          {changed ? (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              changed
            </span>
          ) : null}
        </label>
        <p id={hintId} className="text-xs text-muted-foreground">
          {spec.help}
        </p>
      </div>
      <div className="grid justify-items-start gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2 justify-self-stretch">
          {spec.kind === "switch" ? (
            <Switch
              id={id}
              checked={value === true}
              aria-describedby={describedBy}
              onCheckedChange={onChange}
            />
          ) : (
            <InputGroup className={spec.kind === "number" ? "w-36" : "w-full"}>
              <InputGroupInput
                id={id}
                value={String(value)}
                inputMode={spec.kind === "number" ? "numeric" : "url"}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={
                  spec.kind === "number" ? "tabular-nums" : "font-mono"
                }
                onChange={(e) => onChange(e.target.value.trim())}
              />
              {spec.unit ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupText>{spec.unit}</InputGroupText>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          )}
          {/* The reset slot: only while the value is not the default. */}
          {def !== null && value !== def ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Reset ${spec.label} to ${shown(spec, def)}`}
              onClick={() => {
                onChange(def)
                // The reset goes away with the change: focus its control.
                document.getElementById(id)?.focus()
              }}
            >
              <RotateCcwIcon data-icon="inline-start" />
              Reset to {shown(spec, def)}
            </Button>
          ) : null}
        </div>
        <p
          id={noteId}
          aria-live="polite"
          className={cn(
            "min-h-4 text-xs leading-4 tabular-nums",
            error ? "text-danger-fg" : "text-muted-foreground"
          )}
        >
          {error ?? noteOf(spec)}
        </p>
      </div>
    </div>
  )
}
