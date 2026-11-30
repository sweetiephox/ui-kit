"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ListChecksIcon, PlayIcon } from "lucide-react"

import { JobProgress } from "@/components/kit/job-progress"
import { MainAside } from "@/components/kit/layout"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { PageHeader, Section } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { EmptyState } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { useCommands } from "@/hooks/use-commands"
import { demoApi, type LiveJob } from "@/lib/demo-api"
import {
  regionLabel,
  JOB_KINDS,
  JOB_STATUS,
  REGIONS,
  type JobKind,
  type JobRecord,
  type Region,
} from "@/lib/demo-data"
import { ApiError } from "@/lib/api"
import { dur, plural } from "@/lib/format"
import { useJob } from "@/lib/job"

const STATUS_ID = "current-job-status"

const columns: ListColumn<JobRecord>[] = [
  {
    id: "job",
    header: "Job",
    cell: (job) => (
      <span className="grid gap-0.5 whitespace-normal">
        <span className="font-medium">{JOB_KINDS[job.kind].label}</span>
        <span className="text-xs text-muted-foreground">{job.summary}</span>
      </span>
    ),
  },
  {
    id: "target",
    header: "Region",
    className: "hidden lg:table-cell",
    cell: (job) => regionLabel(job.target),
  },
  {
    id: "state",
    header: "State",
    cell: (job) => <StatusBadge look={statusOf(JOB_STATUS, job.state)} />,
  },
  {
    id: "started",
    header: "Started",
    className: "hidden xl:table-cell",
    cell: (job) => <Time iso={job.startedAt} />,
  },
  {
    id: "took",
    header: "Took",
    align: "end",
    className: "hidden xl:table-cell",
    cell: (job) => dur(job.seconds),
  },
  {
    id: "by",
    header: "By",
    className: "hidden 2xl:table-cell",
    cell: (job) => <span className="font-mono text-xs">{job.by}</span>,
  },
]

/**
 * Long work (patterns/data › Jobs): the backend answers 202 with a job, and
 * useJob polls it until it settles while JobProgress says where it is.
 * - `running` (GET /jobs) resumes a job started before you left the page.
 * - Stop cancels it (POST /jobs/{id}/cancel), behind a confirm.
 * - A settled job refreshes the page, so the history lists it.
 * A rollout to AP South fails at about 70% on purpose, to show the failure.
 */
export function JobsScreen({
  history,
  running = null,
}: {
  history: JobRecord[]
  running?: LiveJob | null
}) {
  const router = useRouter()
  const [kind, setKind] = useState<JobKind>(running?.kind ?? "rotate-certs")
  const [target, setTarget] = useState<Region>(running?.target ?? "eu-west")
  const [pending, setPending] = useState<{
    kind: JobKind
    target: Region
  } | null>(null)
  const job = useJob<LiveJob>({
    endpoint: "/jobs",
    pollMs: 1_000,
    resume: running,
    cancel: (live) => demoApi.cancelJob(live.id),
    onSettled: (state) => {
      const settled = state.phase === "idle" ? null : state.job
      const noun = settled ? JOB_KINDS[settled.kind].noun : "Job"
      const where = settled ? regionLabel(settled.target) : undefined
      if (state.phase === "done")
        toast.add({
          title: `${noun} finished`,
          description: where,
          type: "success",
        })
      if (state.phase === "cancelled")
        toast.add({ title: `${noun} cancelled`, description: where })
      if (state.phase === "failed")
        toast.add({
          title: `${noun} failed`,
          description: state.error,
          type: "error",
        })
      if (state.phase === "lost")
        toast.add({
          title: `${noun}: status unknown`,
          description: state.error,
          type: "warning",
        })
      // The history is the server's: fetch it again to list this job.
      router.refresh()
    },
  })
  const busy = job.state.phase === "running"
  const starting = pending !== null
  const shown = job.state.phase === "idle" ? null : (job.state.job ?? null)

  // Start disables itself once the job runs: focus goes to the job's
  // status, on the frame after the card shows it.
  const focusStatus = () =>
    requestAnimationFrame(() =>
      document.getElementById(STATUS_ID)?.focus({ preventScroll: true })
    )

  async function start(nextKind = kind, nextTarget = target) {
    if (starting || busy) return
    // A new start clears the last outcome from the card.
    job.reset()
    setPending({ kind: nextKind, target: nextTarget })
    try {
      const answer = await demoApi.startJob(nextKind, nextTarget)
      focusStatus()
      job.start(answer.job)
    } catch (error) {
      // Started elsewhere (another tab, another operator): follow that one.
      const other =
        error instanceof ApiError && error.status === 409
          ? await demoApi.jobs().then(
              (page) => page.running,
              () => null
            )
          : null
      if (other) {
        focusStatus()
        job.start(other)
        toast.add({
          title: "Another job is running",
          description: `Following the ${JOB_KINDS[other.kind].noun.toLowerCase()} in ${regionLabel(other.target)}.`,
        })
      } else
        toast.add({
          title: "Couldn’t start the job",
          description: error instanceof Error ? error.message : undefined,
          type: "error",
        })
    } finally {
      setPending(null)
    }
  }

  useCommands(
    (Object.keys(JOB_KINDS) as JobKind[]).map((k) => ({
      id: `jobs:${k}`,
      label: `${JOB_KINDS[k].label} in ${REGIONS.find((r) => r.id === target)?.label}`,
      group: "Jobs",
      icon: <PlayIcon aria-hidden />,
      run: () => {
        setKind(k)
        void start(k, target)
      },
    }))
  )

  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader
        title="Jobs"
        description="Fleet-wide work that takes longer than a request: rollouts, certificate rotation, rebalancing."
      />

      {/* The form and its live status side by side (DESIGN.md §5), never a
          narrow centred card; stacked under lg. */}
      <MainAside
        label="Current job"
        aside={
          <Card>
            <CardHeader>
              <CardTitle>Current job</CardTitle>
              <CardDescription>
                {pending
                  ? `Starting ${JOB_KINDS[pending.kind].label.toLowerCase()} in ${regionLabel(pending.target)}…`
                  : shown
                    ? `${JOB_KINDS[shown.kind].label} in ${regionLabel(shown.target)}`
                    : "Nothing running. A started job shows its progress here."}
              </CardDescription>
            </CardHeader>
            {shown ? (
              <CardContent>
                <JobProgress
                  state={job.state}
                  noun={JOB_KINDS[shown.kind].noun}
                  statusId={STATUS_ID}
                  onCheck={job.check}
                  onCancel={job.cancel}
                  cancelling={job.cancelling}
                  cancelDescription={`Nodes in ${regionLabel(shown.target)} already done keep the change; the rest are left as they are.`}
                >
                  <p className="text-muted-foreground">
                    {plural(shown.progress.total, "node")} in{" "}
                    {regionLabel(shown.target)} updated.
                  </p>
                </JobProgress>
              </CardContent>
            ) : null}
          </Card>
        }
      >
        <Card>
          <CardHeader>
            <CardTitle>Start a job</CardTitle>
            <CardDescription>
              It runs on the controller; you can leave this page and come back.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field className="w-full sm:w-56">
                <FieldLabel id="job-kind-label">Job</FieldLabel>
                <SelectField
                  id="job-kind"
                  labelledBy="job-kind-label"
                  value={kind}
                  onValueChange={setKind}
                  disabled={busy || starting}
                  options={(Object.keys(JOB_KINDS) as JobKind[]).map((k) => ({
                    value: k,
                    label: JOB_KINDS[k].label,
                  }))}
                  className="w-full"
                />
              </Field>
              <Field className="w-full sm:w-44">
                <FieldLabel id="job-target-label">Region</FieldLabel>
                <SelectField
                  id="job-target"
                  labelledBy="job-target-label"
                  value={target}
                  onValueChange={setTarget}
                  disabled={busy || starting}
                  options={REGIONS.map((r) => ({
                    value: r.id,
                    label: r.label,
                  }))}
                  className="w-full"
                />
              </Field>
              {/* aria-disabled while starting keeps focus on the button
                  until the job's status takes it. */}
              <Button
                onClick={() => start()}
                disabled={busy}
                aria-disabled={starting || undefined}
              >
                {starting ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <PlayIcon data-icon="inline-start" aria-hidden />
                )}
                Start
              </Button>
            </div>
          </CardContent>
        </Card>
      </MainAside>

      <Section
        id="history"
        title="Recent jobs"
        description="The last 14, newest first."
      >
        <ListTable
          label="Recent jobs"
          columns={columns}
          rows={history}
          getRowId={(j) => j.id}
          multiline
          skeletonClassName="h-9"
          empty={
            <EmptyState
              icon={ListChecksIcon}
              title="No jobs yet"
              description="Jobs you start appear here when they finish."
            />
          }
        />
      </Section>
    </div>
  )
}
