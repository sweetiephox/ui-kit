"use client"

import { useEffect, useRef, useState } from "react"
import {
  BanIcon,
  CheckIcon,
  CloudOffIcon,
  RefreshCwIcon,
  SquareIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { jobFraction, MAX_MISSES, type Job, type JobState } from "@/lib/job"
import { plural } from "@/lib/format"
import { cn } from "@/lib/utils"

/** A queued job's line: how many jobs are ahead of it, if the backend says. */
function queuedLine(job: Job, noun: string): string {
  const ahead = typeof job.ahead === "number" ? job.ahead : 0
  return ahead > 0
    ? `${noun} queued after ${plural(ahead, "older job")}: they run first, oldest first.`
    : `${noun} queued: it starts shortly.`
}

function runningLine(
  state: Extract<JobState, { phase: "running" }>,
  noun: string,
  share: string | null
): React.ReactNode {
  if (state.misses > 0)
    // The line, not the job: the last answer said it runs. Never "failed".
    return state.misses >= MAX_MISSES
      ? `${noun}: status unknown. The server hasn’t answered ${state.misses} checks in a row${state.lastError ? ` (${state.lastError})` : ""}; the job may still be running. Still checking.`
      : `${noun}: status unknown, reconnecting…`
  if (state.job.waiting) return `${noun} paused: ${state.job.waiting}`
  if (state.job.state === "queued") return queuedLine(state.job, noun)
  if (!share) return `${noun} running…`
  return (
    <>
      {`${noun} running`}
      {/* The share changes on every poll: the progress bar's value text
          carries it, the live region only the state. */}
      <span aria-hidden>{`: ${share}`}</span>
    </>
  )
}

/**
 * A long-running job's line (pairs with `useJob`): a bar while it runs,
 * then "done" with the job's own summary (`children`), cancelled, or why it
 * failed. A live region, so a screen reader hears the state change, not
 * every percent (the share is the progress bar's value text).
 *
 * - Lost polls read "status unknown, reconnecting…" with **Check again**
 *   (`onCheck`), never "failed": only the backend says a job failed.
 * - `onCancel` adds **Stop** behind a ConfirmDialog while the job runs.
 * - When the job settles while focus is on a control that goes away (Stop,
 *   Check again), focus moves to the status line. `statusId` lets a page
 *   focus it too, e.g. after Start disables itself.
 */
export function JobProgress({
  state,
  noun,
  children,
  onCancel,
  cancelling = false,
  cancelDescription = "Work already done stays done; the rest is not started.",
  onCheck,
  statusId,
  className,
}: {
  state: JobState
  /** The action's name ("Reindex", "Export"), kept through the flow. */
  noun: string
  /** Shown under the done line: what the job wrote. */
  children?: React.ReactNode
  /** `useJob().cancel`: shows Stop while the job runs, confirmed first. */
  onCancel?: () => Promise<void> | void
  /** `useJob().cancelling`. */
  cancelling?: boolean
  /** The confirm's body: what stopping keeps and what it drops. */
  cancelDescription?: React.ReactNode
  /** `useJob().check`: Check again while the status is unknown. */
  onCheck?: () => void
  /** The status line's id (it is focusable, tabIndex -1): a page focuses it after Start. */
  statusId?: string
  className?: string
}) {
  const [confirming, setConfirming] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const phase = state.phase
  const reconnecting = phase === "running" && state.misses > 0
  // A settle (or a reconnect) removes Stop / Check again: if focus was on
  // one of them, or fell to <body> with it, hand it to the status line.
  const hadFocus = useRef(false)
  const shape = `${phase}:${reconnecting}`
  useEffect(() => {
    if (!hadFocus.current) return
    hadFocus.current = false
    const active = document.activeElement
    if (!active || active === document.body || !box.current?.contains(active))
      status.current?.focus({ preventScroll: true })
  }, [shape])

  if (phase === "idle") return null
  const job = state.job
  const fraction = job ? jobFraction(job) : null
  const percent = fraction === null ? null : Math.floor(fraction * 100)
  const share = percent === null ? null : `${percent}%`
  const verb = noun.toLowerCase()
  const trackFocus = () => {
    hadFocus.current = true
  }

  return (
    <div
      ref={box}
      data-slot="job-progress"
      className={cn(
        "grid gap-2 rounded-lg bg-muted/50 p-3 text-sm",
        phase === "failed" && "bg-danger-bg",
        (phase === "lost" || reconnecting) && "bg-warn-bg",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p
          ref={status}
          id={statusId}
          role="status"
          aria-live="polite"
          tabIndex={-1}
          className="flex min-h-5 min-w-0 flex-[1_1_14rem] items-start gap-2 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex h-5 shrink-0 items-center">
            {reconnecting || phase === "lost" ? (
              <CloudOffIcon className="size-4 text-warn-fg" aria-hidden />
            ) : phase === "running" ? (
              <Spinner className="size-4" aria-hidden />
            ) : phase === "done" ? (
              <CheckIcon className="size-4 text-ok-fg" aria-hidden />
            ) : phase === "cancelled" ? (
              <BanIcon className="size-4 text-muted-foreground" aria-hidden />
            ) : (
              <TriangleAlertIcon
                className="size-4 text-danger-fg"
                aria-hidden
              />
            )}
          </span>
          <span className="min-w-0 tabular-nums">
            {phase === "running"
              ? runningLine(state, noun, share)
              : phase === "done"
                ? `${noun} done.`
                : phase === "cancelled"
                  ? share
                    ? `${noun} cancelled at ${share}.`
                    : `${noun} cancelled.`
                  : phase === "lost"
                    ? `${noun}: status unknown. ${state.error}`
                    : `${noun} failed: ${state.error}`}
          </span>
        </p>
        {phase === "running" && (onCheck || onCancel) ? (
          <span className="flex shrink-0 gap-2">
            {reconnecting && onCheck ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onCheck}
                onFocus={trackFocus}
              >
                <RefreshCwIcon data-icon="inline-start" aria-hidden />
                Check again
              </Button>
            ) : null}
            {onCancel ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirming(true)}
                onFocus={trackFocus}
                aria-disabled={cancelling || undefined}
              >
                {cancelling ? (
                  <Spinner data-icon="inline-start" aria-hidden />
                ) : (
                  <SquareIcon data-icon="inline-start" aria-hidden />
                )}
                Stop
              </Button>
            ) : null}
          </span>
        ) : null}
      </div>
      {phase === "running" && !state.job.waiting ? (
        <div
          role="progressbar"
          aria-label={`${noun} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          aria-valuetext={
            reconnecting
              ? `${share ?? "starting"}, status unknown`
              : share
                ? `${share} done`
                : "starting"
          }
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              "h-full origin-left rounded-full bg-primary transition-transform motion-reduce:transition-none",
              reconnecting && "bg-muted-foreground/50",
              fraction === null &&
                !reconnecting &&
                "animate-pulse motion-reduce:animate-none"
            )}
            // A floor keeps a just-started job visible; unknown totals show a pulsing sliver.
            style={{ transform: `scaleX(${Math.max(fraction ?? 0, 0.04)})` }}
          />
        </div>
      ) : null}
      {phase === "done" ? children : null}
      {onCancel ? (
        <ConfirmDialog
          open={confirming && phase === "running"}
          onOpenChange={setConfirming}
          title={`Stop the ${verb}?`}
          description={cancelDescription}
          action={`Stop ${verb}`}
          onConfirm={async () => {
            hadFocus.current = true
            await onCancel()
          }}
        />
      ) : null}
    </div>
  )
}
