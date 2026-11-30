"use client"

import { useRef, useState } from "react"
import { flushSync } from "react-dom"

import { Definition, DefinitionList } from "@/components/kit/definition"
import { FormBar, focusFormBarStatus } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { SelectField } from "@/components/kit/select-field"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { fieldErrors } from "@/lib/api"
import { demoApi, type NodeInput } from "@/lib/demo-api"
import {
  isIPv4,
  regionLabel,
  regionOfName,
  REGIONS,
  ROLES,
  TEAMS,
  type Region,
  type Role,
  type Team,
} from "@/lib/demo-data"
import { DASH, num, plural } from "@/lib/format"

type Draft = {
  name: string
  region: Region | null
  role: Role | null
  address: string
  capacity: string
  team: Team | null
  tags: string
  note: string
}

const EMPTY: Draft = {
  name: "",
  region: null,
  role: null,
  address: "",
  capacity: "2000",
  team: null,
  tags: "",
  note: "",
}

const FIELDS = [
  "name",
  "region",
  "role",
  "address",
  "capacity",
  "team",
  "tags",
  "note",
] as const
type FieldKey = (typeof FIELDS)[number]

const LABEL: Record<FieldKey, string> = {
  name: "Name",
  region: "Region",
  role: "Role",
  address: "Address",
  capacity: "Capacity",
  team: "Team",
  tags: "Tags",
  note: "Note",
}

/** What the client can check alone. The server adds the rest (422). */
function check(
  draft: Draft,
  creating: boolean
): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {}
  if (creating && !/^[a-z]{3}-(edge|relay|exit)-\d{2}$/.test(draft.name))
    errors.name = "Site, role and a two-digit number, joined by dashes."
  else if (creating && !regionOfName(draft.name))
    errors.name = "The site isn’t one the fleet has."
  const site = creating ? regionOfName(draft.name) : null
  if (!draft.region) errors.region = "Pick a region."
  else if (site && site !== draft.region)
    errors.region = `The name’s site is in ${regionLabel(site)}.`
  if (!draft.role) errors.role = "Pick a role."
  if (!isIPv4(draft.address))
    errors.address = "Four numbers from 0 to 255, separated by dots."
  const capacity = Number(draft.capacity)
  if (!Number.isInteger(capacity) || capacity < 50 || capacity > 5000)
    errors.capacity = "Between 50 and 5,000 sessions."
  if (!draft.team) errors.team = "Pick the owning team."
  return errors
}

/**
 * The create and edit form (patterns/create-edit): fieldsets in a MainAside
 * with a live summary of the node beside them (stacked under lg),
 * errors under their fields (the client's checks on blur and submit, the
 * server's 422 after it), the FormBar saying why Save is disabled, and the
 * leave guard while there are unsaved edits. Try the name `ams-edge-01` or
 * the address `10.20.11.11`: the server refuses them, the form says where.
 *
 * The fields are locked while a save runs: what is sent is what the form
 * shows, so the success can leave the page without dropping a later edit.
 * Discard offers Undo until the next edit.
 */
export function NodeForm({
  initial,
  editing,
}: {
  /** The node being edited; leave out to enrol a new one. */
  initial?: NodeInput
  editing?: string
}) {
  const creating = editing === undefined
  const start: Draft = initial
    ? {
        ...initial,
        capacity: String(initial.capacity),
        tags: initial.tags.join(", "),
      }
    : EMPTY
  const [saved, setSaved] = useState(start)
  const [draft, setDraft] = useState(start)
  const [touched, setTouched] = useState<ReadonlySet<FieldKey>>(new Set())
  const [server, setServer] = useState<Partial<Record<FieldKey, string>>>({})
  /** Server messages no field shows (FormBar errors). */
  const [other, setOther] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  /** The open Undo toast of the last Discard, closed by the next edit. */
  const undoToast = useRef<string | null>(null)

  const changed = FIELDS.filter((key) => draft[key] !== saved[key])
  const dirty = changed.length > 0
  // On while saving too: leaving mid-save asks (and `done` then stays put).
  const guard = useLeaveGuard(dirty)
  const local = check(draft, creating)
  const errorOf = (key: FieldKey) =>
    server[key] ?? (touched.has(key) ? local[key] : undefined)
  const invalid = Object.keys(local).length

  function closeUndo() {
    if (undoToast.current) toast.close(undoToast.current)
    undoToast.current = null
  }

  function set<K extends FieldKey>(key: K, value: Draft[K]) {
    // A newer edit: Undo would overwrite it with the discarded draft.
    closeUndo()
    setDraft((d) => ({ ...d, [key]: value }))
    // The server's message was about the old value.
    setServer(({ [key]: _gone, ...rest }) => (void _gone, rest))
    setOther([])
  }

  /** Enrol: the region follows the name's site until one is picked by hand. */
  function setName(name: string) {
    const site = regionOfName(name)
    set("name", name)
    if (site && !touched.has("region")) set("region", site)
  }

  /** Back to the saved values, in place; the toast can put the edits back. */
  function discard(event: React.MouseEvent) {
    const edits = draft
    // The draft Discard leaves: Undo applies only while it is still there.
    const baseline = saved
    closeUndo()
    setDraft(baseline)
    setServer({})
    setOther([])
    setTouched(new Set())
    // Discard disables itself: focus goes to the status line (§12).
    focusFormBarStatus(event.currentTarget)
    undoToast.current = toastUndo({
      title: "Changes discarded",
      description: plural(changed.length, "change"),
      onUndo: () => {
        undoToast.current = null
        setDraft((current) => (current === baseline ? edits : current))
      },
    })
  }
  const touch = (key: FieldKey) => setTouched((t) => new Set(t).add(key))

  function focusFirst(errors: Partial<Record<FieldKey, string>>) {
    const first = FIELDS.find((key) => errors[key])
    // Every control's id is node-<field>, the select triggers' too.
    const el = first ? document.getElementById(`node-${first}`) : null
    // Centred, so the sticky save bar never covers it.
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: "center" })
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    setTouched(new Set(FIELDS))
    if (invalid) {
      focusFirst(local)
      return
    }
    const input: NodeInput = {
      name: editing ?? draft.name,
      region: draft.region!,
      role: draft.role!,
      address: draft.address,
      capacity: Number(draft.capacity),
      team: draft.team!,
      tags: draft.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      note: draft.note,
    }
    setBusy(true)
    try {
      if (creating) await demoApi.createNode(input)
      else await demoApi.updateNode(editing, input)
      setSaved(draft)
      toast.add({
        title: creating ? "Node enrolled" : "Node saved",
        description: input.name,
        type: "success",
      })
      guard.done(`/demo/nodes/${encodeURIComponent(input.name)}`)
    } catch (error) {
      // Unlock the fields first: a disabled control can't take focus.
      flushSync(() => setBusy(false))
      const { fields, other } = fieldErrors(error, FIELDS)
      if (Object.keys(fields).length || other.length) {
        setServer(fields)
        setOther(other)
        // The first field with an error; none: the bar, which lists them.
        if (Object.keys(fields).length) focusFirst(fields)
        else focusFormBarStatus(form)
      } else {
        toast.add({
          title: creating
            ? "Couldn’t enrol the node"
            : "Couldn’t save the node",
          description: error instanceof Error ? error.message : undefined,
          type: "error",
        })
        focusFormBarStatus(form)
      }
    }
  }

  const errorCount = FIELDS.filter((key) => errorOf(key)).length
  const status = busy
    ? creating
      ? "Enrolling…"
      : "Saving…"
    : errorCount
      ? `${plural(errorCount, "field")} to fix: ${FIELDS.filter((key) =>
          errorOf(key)
        )
          .map((key) => LABEL[key])
          .join(", ")}.`
      : dirty
        ? `${plural(changed.length, "unsaved change")}.`
        : creating
          ? "Fill in the node’s details."
          : "No changes."

  const describe = (key: FieldKey) => `node-${key}-hint`
  const hint = (key: FieldKey, text: React.ReactNode) => {
    const error = errorOf(key)
    return error ? (
      <FieldError id={describe(key)}>{error}</FieldError>
    ) : text ? (
      <FieldDescription id={describe(key)}>{text}</FieldDescription>
    ) : null
  }
  const invalidAttr = (key: FieldKey) => (errorOf(key) ? true : undefined)
  const target = editing
    ? `/demo/nodes/${encodeURIComponent(editing)}`
    : "/demo/nodes"

  return (
    <form onSubmit={submit} noValidate className="grid gap-8">
      <MainAside
        width="sm"
        label="Summary"
        aside={
          <NodeSummary
            draft={draft}
            name={editing ?? draft.name}
            changed={creating ? [] : changed}
            status={status}
          />
        }
      >
        {/* Locked while saving: the save sends what is shown here. */}
        <fieldset disabled={busy} className="grid min-w-0 gap-8">
          <FieldSet>
            <FieldLegend>Identity</FieldLegend>
            <FieldGroup>
              {creating ? (
                <Field data-invalid={invalidAttr("name")}>
                  <FieldLabel htmlFor="node-name">Name</FieldLabel>
                  <Input
                    id="node-name"
                    className="font-mono sm:w-64"
                    spellCheck={false}
                    autoComplete="off"
                    value={draft.name}
                    aria-invalid={invalidAttr("name")}
                    aria-describedby={describe("name")}
                    onBlur={() => touch("name")}
                    onChange={(e) =>
                      setName(e.target.value.trim().toLowerCase())
                    }
                  />
                  {hint(
                    "name",
                    "Site, role and a two-digit number. The site sets the region. It can’t be changed later."
                  )}
                </Field>
              ) : null}
              <div className="grid gap-6 sm:grid-cols-2">
                <Field data-invalid={invalidAttr("region")}>
                  <FieldLabel id="node-region-label">Region</FieldLabel>
                  <SelectField
                    id="node-region"
                    labelledBy="node-region-label"
                    aria-describedby={describe("region")}
                    aria-invalid={invalidAttr("region")}
                    placeholder="Pick a region"
                    value={draft.region}
                    onValueChange={(value) => {
                      set("region", value)
                      touch("region")
                    }}
                    options={REGIONS.map((r) => ({
                      value: r.id,
                      label: r.label,
                      hint: r.sites.join(", "),
                    }))}
                    className="w-full"
                  />
                  {hint("region", null)}
                </Field>
                <Field data-invalid={invalidAttr("role")}>
                  <FieldLabel id="node-role-label">Role</FieldLabel>
                  <SelectField
                    id="node-role"
                    labelledBy="node-role-label"
                    aria-describedby={describe("role")}
                    aria-invalid={invalidAttr("role")}
                    placeholder="Pick a role"
                    value={draft.role}
                    onValueChange={(value) => {
                      set("role", value)
                      touch("role")
                    }}
                    options={ROLES.map((role) => ({
                      value: role,
                      label: role,
                    }))}
                    className="w-full"
                  />
                  {hint("role", null)}
                </Field>
              </div>
            </FieldGroup>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Network</FieldLegend>
            <FieldGroup>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field data-invalid={invalidAttr("address")}>
                  <FieldLabel htmlFor="node-address">Address</FieldLabel>
                  <Input
                    id="node-address"
                    className="font-mono"
                    inputMode="decimal"
                    spellCheck={false}
                    autoComplete="off"
                    value={draft.address}
                    aria-invalid={invalidAttr("address")}
                    aria-describedby={describe("address")}
                    onBlur={() => touch("address")}
                    onChange={(e) => set("address", e.target.value.trim())}
                  />
                  {hint("address", "The private IPv4 the agent listens on.")}
                </Field>
                <Field data-invalid={invalidAttr("capacity")}>
                  <FieldLabel htmlFor="node-capacity">Capacity</FieldLabel>
                  <InputGroup className="sm:w-40">
                    <InputGroupInput
                      id="node-capacity"
                      className="tabular-nums"
                      inputMode="numeric"
                      autoComplete="off"
                      value={draft.capacity}
                      aria-invalid={invalidAttr("capacity")}
                      aria-describedby={describe("capacity")}
                      onBlur={() => touch("capacity")}
                      onChange={(e) => set("capacity", e.target.value.trim())}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>sessions</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                  {hint("capacity", "New sessions go elsewhere past this.")}
                </Field>
              </div>
            </FieldGroup>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Ownership</FieldLegend>
            <FieldGroup>
              <Field data-invalid={invalidAttr("team")}>
                <FieldLabel id="node-team-label">Team</FieldLabel>
                <SelectField
                  id="node-team"
                  labelledBy="node-team-label"
                  aria-describedby={describe("team")}
                  aria-invalid={invalidAttr("team")}
                  placeholder="Pick a team"
                  value={draft.team}
                  onValueChange={(value) => {
                    set("team", value)
                    touch("team")
                  }}
                  options={TEAMS.map((team) => ({ value: team, label: team }))}
                  className="w-full sm:w-64"
                />
                {hint("team", "Gets the alerts for this node.")}
              </Field>
              <Field data-invalid={invalidAttr("tags")}>
                <FieldLabel htmlFor="node-tags">
                  Tags{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  id="node-tags"
                  className="font-mono"
                  spellCheck={false}
                  autoComplete="off"
                  value={draft.tags}
                  aria-invalid={invalidAttr("tags")}
                  aria-describedby={describe("tags")}
                  onChange={(e) => set("tags", e.target.value)}
                />
                {hint("tags", "Separate tags with commas.")}
              </Field>
              <Field data-invalid={invalidAttr("note")}>
                <FieldLabel htmlFor="node-note">
                  Note{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </FieldLabel>
                <Textarea
                  id="node-note"
                  rows={3}
                  value={draft.note}
                  aria-invalid={invalidAttr("note")}
                  aria-describedby={describe("note")}
                  onChange={(e) => set("note", e.target.value)}
                />
                {hint("note", "Shown on the node’s page. Say why, not what.")}
              </Field>
            </FieldGroup>
          </FieldSet>
        </fieldset>
      </MainAside>

      <FormBar status={status} errors={other}>
        {creating ? null : (
          // In place: back to the saved values (Cancel leaves the page).
          <Button
            type="button"
            variant="ghost"
            disabled={!dirty || busy}
            onClick={discard}
          >
            Discard
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => guard.leave(target)}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant={dirty ? "default" : "outline"}
          disabled={busy || (!creating && !dirty)}
        >
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {creating ? "Enrol node" : "Save node"}
        </Button>
      </FormBar>
      <LeaveGuardDialog
        guard={guard}
        description={
          busy
            ? "The save is still running. If you leave now, you won’t see whether it worked."
            : undefined
        }
      />
    </form>
  )
}

/** The aside: the node as it will be saved, updated as you type. */
function NodeSummary({
  draft,
  name,
  changed,
  status,
}: {
  draft: Draft
  name: string
  /** Edited fields (edit only), marked "changed". */
  changed: readonly FieldKey[]
  status: string
}) {
  const region = REGIONS.find((r) => r.id === draft.region)
  const capacity = Number(draft.capacity)
  const label = (key: FieldKey) =>
    changed.includes(key) ? (
      <>
        {LABEL[key]} <span className="text-muted-foreground/80">· changed</span>
      </>
    ) : (
      LABEL[key]
    )
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>{status}</CardDescription>
      </CardHeader>
      <CardContent>
        <DefinitionList columns={2}>
          <Definition label={label("name")} span>
            {name ? <span className="font-mono">{name}</span> : DASH}
          </Definition>
          <Definition label={label("region")}>
            {region ? region.label : DASH}
          </Definition>
          <Definition label={label("role")}>{draft.role ?? DASH}</Definition>
          <Definition label={label("address")}>
            {draft.address ? (
              <span className="font-mono">{draft.address}</span>
            ) : (
              DASH
            )}
          </Definition>
          <Definition label={label("capacity")} valueClassName="tabular-nums">
            {Number.isInteger(capacity) && draft.capacity
              ? `${num(capacity)} sessions`
              : DASH}
          </Definition>
          <Definition label={label("team")} span>
            {draft.team ?? DASH}
          </Definition>
        </DefinitionList>
      </CardContent>
    </Card>
  )
}
