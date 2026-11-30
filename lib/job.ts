/**
 * Following a long-running job: the "202 + poll" pattern. An action the
 * backend can't finish inside one request answers 202 `{ job }`; the page
 * then polls the job's endpoint until it is done or failed.
 *
 *   const job = useJob({ endpoint: "/jobs", onSettled: () => poll.reload() })
 *   const answer = await api.reindex()          // 202 { job: {...} }
 *   job.start(answer.job)
 *   <JobProgress state={job.state} noun="Reindex" onCheck={job.check} />
 *
 * A failed poll is not a failed job: the state stays `running` with
 * `misses` counted (JobProgress says "status unknown, reconnecting…") and
 * polling backs off. Only the backend's own answer settles a job: `done`,
 * `failed`, `cancelled`, or `lost` when it no longer knows the job (404).
 *
 * `jobReducer` is the pure state machine; `useJob` drives it with a timer.
 */

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useReducer,
  useRef,
  useState,
} from "react"

import { ApiError, request, segment, type Fetcher } from "@/lib/api"

/** What the kit needs from a job record. A backend may send more fields. */
export type Job = {
  id: string | number
  state: "queued" | "running" | "done" | "failed" | "cancelled"
  /**
   * Some backends report a cancelled job as `failed` with this flag: the kit
   * reads that as cancelled too.
   */
  cancelled?: boolean | null
  progress?: {
    /** Work units done / in all; the share is shown, not the counts. */
    done?: number | null
    total?: number | null
    /** Why a failed job failed, in the backend's words. */
    error?: string | null
  }
  /**
   * Set while the job can't move (a paused worker, a lock): `useJob` polls
   * slowly and `JobProgress` shows this text instead of the bar.
   */
  waiting?: string | null
  /** Jobs ahead of a queued one (oldest first). */
  ahead?: number | null
  finished_at?: string | null
}

export type JobState<J extends Job = Job> =
  | { phase: "idle" }
  /**
   * `seq` counts answers, so an unchanged answer still schedules the next
   * poll. `misses`: polls failed in a row since the last answer (0 when the
   * last one answered); `lastError` is the latest one's message.
   */
  | {
      phase: "running"
      job: J
      misses: number
      seq: number
      lastError?: string
    }
  | { phase: "done"; job: J }
  | { phase: "failed"; job: J | null; error: string }
  | { phase: "cancelled"; job: J }
  /** The backend no longer knows the job (404): its outcome is unknown. */
  | { phase: "lost"; job: J; error: string }

export type JobAction<J extends Job = Job> =
  | { type: "started"; job: J }
  | { type: "polled"; job: J }
  /** A poll failed. `gone`: the job is unknown (404), so polling stops. */
  | { type: "poll_failed"; error: string; gone: boolean }
  | { type: "reset" }

/**
 * Polls in a row that fail (a backend restart, a dropped request) before
 * JobProgress says the server isn't answering. Polling never gives up on a
 * job: it backs off to `slowPollMs`.
 */
export const MAX_MISSES = 5
export const POLL_MS = 2_000
/** A waiting job, or a hidden tab: nothing moves fast, poll slowly. */
export const SLOW_POLL_MS = 30_000

/** A cancelled job: `state: "cancelled"`, or `failed` with `cancelled: true`. */
export function isCancelled(job: Job): boolean {
  return (
    job.state === "cancelled" || (job.state === "failed" && !!job.cancelled)
  )
}

function settle<J extends Job>(job: J, seq = 0): JobState<J> {
  if (job.state === "done") return { phase: "done", job }
  if (isCancelled(job)) return { phase: "cancelled", job }
  if (job.state === "failed")
    return {
      phase: "failed",
      job,
      error: job.progress?.error?.trim() || "The job failed.",
    }
  return { phase: "running", job, misses: 0, seq }
}

export function jobReducer<J extends Job>(
  state: JobState<J>,
  action: JobAction<J>
): JobState<J> {
  switch (action.type) {
    case "started":
      return settle(action.job)
    case "polled":
      // A poll answered after the job settled or was reset changes nothing.
      // Ids compare as strings: a backend that sends 12, then "12", means
      // the same job. The id keeps the type it started with, so the poll
      // effect isn't re-keyed by a type change.
      if (
        state.phase !== "running" ||
        String(action.job.id) !== String(state.job.id)
      )
        return state
      return settle({ ...action.job, id: state.job.id }, state.seq + 1)
    case "poll_failed": {
      if (state.phase !== "running") return state
      // Only a 404 ends the job: the backend says it doesn't know it. Any
      // other failure is the line, not the job: keep it running, count it.
      if (action.gone)
        return {
          phase: "lost",
          job: state.job,
          error:
            "The server no longer knows this job (it restarted or cleaned it up). Check the result before starting it again.",
        }
      return {
        ...state,
        misses: state.misses + 1,
        lastError: action.error,
        seq: state.seq + 1,
      }
    }
    case "reset":
      return { phase: "idle" }
  }
}

/** done / total as a 0–1 fraction; null while the total is not known yet. */
export function jobFraction(job: Job): number | null {
  const total = job.progress?.total
  if (typeof total !== "number" || total <= 0) return null
  const done = job.progress?.done
  return Math.min(1, Math.max(0, (typeof done === "number" ? done : 0) / total))
}

/** The state a page resumes from a job its detail already carries; idle when none. */
export function resumedState<J extends Job>(
  job: J | null | undefined
): JobState<J> {
  return job ? settle(job) : { phase: "idle" }
}

/**
 * A 409 to a second press while the same job is queued or running, with
 * the body `{ detail, job }`: that job, to follow instead. Null otherwise.
 */
export function runningJobOf<J extends Job = Job>(caught: unknown): J | null {
  if (!(caught instanceof ApiError) || caught.status !== 409) return null
  const detail = caught.detail as { job?: J } | null
  const job = detail && typeof detail === "object" ? detail.job : undefined
  return job && (typeof job.id === "number" || typeof job.id === "string")
    ? job
    : null
}

/** One key per settled outcome, so `onSettled` runs once for it. */
function settledKeyOf(state: JobState<Job>): string {
  return state.phase === "idle" || state.phase === "running"
    ? ""
    : `${state.phase}:${state.job?.id ?? ""}:${state.job?.finished_at ?? ""}`
}

/** The wait before the next poll: `pollMs`, doubling per miss up to `slowPollMs`. */
export function pollDelay(
  misses: number,
  pollMs: number,
  slowPollMs: number
): number {
  return misses > 0
    ? Math.min(pollMs * 2 ** Math.min(misses, 16), slowPollMs)
    : pollMs
}

export type UseJobOptions<J extends Job> = {
  /**
   * Where a job is read: a base path (`"/jobs"` polls `/jobs/{id}`) or a
   * function of the id. Paths are relative to the fetcher (`/api` for `request`).
   */
  endpoint: string | ((id: J["id"]) => string)
  /** Default `request` (the browser client). Tests pass a stub. */
  fetcher?: Fetcher
  /** Runs once when the job settles: done, failed, cancelled or lost (not for a job resumed settled). */
  onSettled?: (state: JobState<J>) => void
  /**
   * Ask the backend to cancel the running job (e.g. POST /jobs/{id}/cancel).
   * Return the job it answers with (or `{ job }`) to show it at once; return
   * nothing and the hook polls now. A 409 (the job already finished) polls
   * now instead of throwing; any other error is thrown from `cancel()`.
   * Without it, `useJob` returns no `cancel`.
   */
  cancel?: (job: J) => Promise<J | { job: J } | void>
  /** The job the page's data already carries: followed from mount while it runs. */
  resume?: J | null
  pollMs?: number
  slowPollMs?: number
}

/**
 * Follow one job: `start(job)` after the 202, then the hook polls every
 * `pollMs` while it runs, `slowPollMs` while the job is `waiting` or the
 * tab is hidden. Each poll is aborted on unmount or reset.
 */
export function useJob<J extends Job = Job>({
  endpoint,
  fetcher = request,
  onSettled,
  resume,
  cancel: cancelJob,
  pollMs = POLL_MS,
  slowPollMs = SLOW_POLL_MS,
}: UseJobOptions<J>) {
  const [state, dispatch] = useReducer(jobReducer<J>, resume, resumedState<J>)
  // Read once, on mount: the outcome the page already showed before.
  const [resumedKey] = useState(() => settledKeyOf(resumedState(resume)))
  const runningId = state.phase === "running" ? state.job.id : null
  const seq = state.phase === "running" ? state.seq : -1
  const slow = state.phase === "running" && !!state.job.waiting
  const misses = state.phase === "running" ? state.misses : 0
  const running = runningId !== null
  // A tab coming back to the front polls at once instead of finishing the
  // slow hidden-tab wait; going to the back switches to the slow pace.
  const [wake, setWake] = useState(0)
  const woke = useRef(false)
  useEffect(() => {
    if (!running || typeof document === "undefined") return
    const onVisibility = () => {
      woke.current = !document.hidden
      setWake((n) => n + 1)
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [running])

  const read = useEffectEvent((id: J["id"], signal: AbortSignal) =>
    fetcher<J>(
      typeof endpoint === "function"
        ? endpoint(id)
        : `${endpoint}/${segment(String(id))}`,
      { signal }
    )
  )

  useEffect(() => {
    if (runningId === null) return
    const abort = new AbortController()
    const hidden = typeof document !== "undefined" && document.hidden
    const now = woke.current && !hidden
    woke.current = false
    const timer = setTimeout(
      async () => {
        try {
          const job = await read(runningId, abort.signal)
          dispatch({ type: "polled", job })
        } catch (caught) {
          if (abort.signal.aborted) return
          dispatch({
            type: "poll_failed",
            error: caught instanceof Error ? caught.message : "request failed",
            gone: caught instanceof ApiError && caught.status === 404,
          })
        }
      },
      now
        ? 0
        : slow || hidden
          ? slowPollMs
          : pollDelay(misses, pollMs, slowPollMs)
    )
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
    // Every answer (seq) schedules the next poll; a visibility change (wake)
    // reschedules the one pending.
  }, [runningId, seq, slow, misses, pollMs, slowPollMs, wake])

  const settledKey = settledKeyOf(state)
  // The latest callback and state, without re-running the effect for them.
  const notify = useEffectEvent(() => onSettled?.(state))
  useEffect(() => {
    if (settledKey && settledKey !== resumedKey) notify()
  }, [settledKey, resumedKey])

  const start = useCallback((job: J) => dispatch({ type: "started", job }), [])
  const reset = useCallback(() => dispatch({ type: "reset" }), [])
  /** Poll now (the "Check again" button), instead of waiting for the timer. */
  const check = useCallback(() => {
    woke.current = true
    setWake((n) => n + 1)
  }, [])

  const [cancelling, setCancelling] = useState(false)
  // The latest job and callback for `cancel`, which is stable across renders.
  const latest = useRef({ job: null as J | null, cancelJob })
  useEffect(() => {
    latest.current = {
      job: state.phase === "running" ? state.job : null,
      cancelJob,
    }
  })
  const cancel = useCallback(async () => {
    const { job: current, cancelJob: send } = latest.current
    if (!send || !current) return
    setCancelling(true)
    try {
      const answer = await send(current)
      const job =
        answer && typeof answer === "object" && "job" in answer
          ? answer.job
          : answer
      if (job && typeof job === "object" && "state" in job)
        dispatch({ type: "polled", job })
      else check()
    } catch (caught) {
      // Already finished: the next poll shows how.
      if (caught instanceof ApiError && caught.status === 409) check()
      else throw caught
    } finally {
      setCancelling(false)
    }
  }, [check])

  return {
    state,
    start,
    reset,
    check,
    /** Present when `cancel` was passed: cancels the running job. */
    cancel: cancelJob ? cancel : undefined,
    /** A cancel request is in flight. */
    cancelling,
  }
}
