import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError, type Fetcher } from "@/lib/api"
import {
  jobFraction,
  jobReducer,
  MAX_MISSES,
  POLL_MS,
  runningJobOf,
  SLOW_POLL_MS,
  useJob,
  type Job,
  type JobState,
} from "@/lib/job"

const running = (over: Partial<Job> = {}): Job => ({
  id: 7,
  state: "running",
  progress: { done: 1, total: 4 },
  ...over,
})

/** A fetcher that answers each call from the queue (a value or an error). */
function queued(answers: Array<Job | Error>) {
  const calls: string[] = []
  const fetcher = vi.fn(async (path: string) => {
    calls.push(path)
    const next = answers.shift()
    if (!next) throw new Error("no more answers")
    if (next instanceof Error) throw next
    return next
  })
  return { fetcher: fetcher as unknown as Fetcher, calls }
}

describe("jobReducer", () => {
  const idle: JobState = { phase: "idle" }

  it("starts running, done or failed from the job's own state", () => {
    expect(jobReducer(idle, { type: "started", job: running() }).phase).toBe(
      "running"
    )
    expect(
      jobReducer(idle, { type: "started", job: running({ state: "done" }) })
        .phase
    ).toBe("done")
    const failed = jobReducer(idle, {
      type: "started",
      job: running({ state: "failed", progress: { error: "disk full" } }),
    })
    expect(failed).toMatchObject({ phase: "failed", error: "disk full" })
  })

  it("ignores a poll for another job or after settling", () => {
    const state = jobReducer(idle, { type: "started", job: running() })
    expect(jobReducer(state, { type: "polled", job: running({ id: 8 }) })).toBe(
      state
    )
    const done: JobState = { phase: "done", job: running({ state: "done" }) }
    expect(jobReducer(done, { type: "polled", job: running() })).toBe(done)
  })

  it("counts misses without failing the job; a 404 loses it", () => {
    // A lost poll is the line, not the job: it never reads "failed".
    let state = jobReducer(idle, { type: "started", job: running() })
    for (let i = 1; i <= MAX_MISSES + 3; i++) {
      state = jobReducer(state, {
        type: "poll_failed",
        error: "x",
        gone: false,
      })
      expect(state).toMatchObject({
        phase: "running",
        misses: i,
        lastError: "x",
      })
    }
    // The next answer clears the misses.
    state = jobReducer(state, { type: "polled", job: running() })
    expect(state).toMatchObject({ phase: "running", misses: 0 })

    const fresh = jobReducer(idle, { type: "started", job: running() })
    expect(
      jobReducer(fresh, { type: "poll_failed", error: "x", gone: true }).phase
    ).toBe("lost")
  })

  it("resets to idle", () => {
    const state = jobReducer(idle, { type: "started", job: running() })
    expect(jobReducer(state, { type: "reset" })).toEqual({ phase: "idle" })
  })
})

describe("jobFraction", () => {
  it("is done/total, clamped, null without a total", () => {
    expect(jobFraction(running())).toBe(0.25)
    expect(jobFraction(running({ progress: { done: 9, total: 4 } }))).toBe(1)
    expect(jobFraction(running({ progress: { done: 3 } }))).toBeNull()
  })
})

describe("runningJobOf", () => {
  it("returns the job from a 409 body only", () => {
    const job = running()
    expect(runningJobOf(new ApiError(409, "busy", { job }))).toBe(job)
    expect(runningJobOf(new ApiError(500, "x", { job }))).toBeNull()
    expect(runningJobOf(new Error("x"))).toBeNull()
  })
})

describe("useJob", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const tick = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms)
    })

  it("polls the endpoint until done and calls onSettled once", async () => {
    const { fetcher, calls } = queued([
      running({ progress: { done: 2, total: 4 } }),
      running({ state: "done", finished_at: "2026-11-21T10:00:00Z" }),
    ])
    const onSettled = vi.fn()
    const { result } = renderHook(() =>
      useJob({ endpoint: "/jobs", fetcher, onSettled })
    )
    expect(result.current.state.phase).toBe("idle")

    act(() => result.current.start(running()))
    expect(result.current.state.phase).toBe("running")
    expect(calls).toEqual([])

    await tick(POLL_MS)
    expect(calls).toEqual(["/jobs/7"])
    expect(result.current.state).toMatchObject({ phase: "running", seq: 1 })

    await tick(POLL_MS)
    expect(result.current.state.phase).toBe("done")
    expect(onSettled).toHaveBeenCalledTimes(1)

    await tick(POLL_MS * 3)
    expect(calls).toHaveLength(2)
  })

  it("takes a function endpoint and polls slowly while waiting", async () => {
    const { fetcher, calls } = queued([running({ state: "done" })])
    const { result } = renderHook(() =>
      useJob({ endpoint: (id) => `/tasks/${id}/status`, fetcher })
    )
    act(() =>
      result.current.start(running({ waiting: "the worker is paused" }))
    )
    await tick(POLL_MS)
    expect(calls).toEqual([])
    await tick(SLOW_POLL_MS - POLL_MS)
    expect(calls).toEqual(["/tasks/7/status"])
    expect(result.current.state.phase).toBe("done")
  })

  it("loses the job at once when it is gone (404), never 'failed'", async () => {
    const { fetcher } = queued([new ApiError(404, "not found")])
    const { result } = renderHook(() => useJob({ endpoint: "/jobs", fetcher }))
    act(() => result.current.start(running()))
    await tick(POLL_MS)
    expect(result.current.state.phase).toBe("lost")
  })

  it("keeps polling through a transient error", async () => {
    const { fetcher } = queued([
      new Error("network"),
      running({ state: "done" }),
    ])
    const { result } = renderHook(() => useJob({ endpoint: "/jobs", fetcher }))
    act(() => result.current.start(running()))
    await tick(POLL_MS)
    expect(result.current.state).toMatchObject({ phase: "running", misses: 1 })
    // Backs off after a miss: twice the pace.
    await tick(POLL_MS)
    expect(result.current.state.phase).toBe("running")
    await tick(POLL_MS)
    expect(result.current.state.phase).toBe("done")
  })

  it("resumes a running job on mount and does not announce a settled one", async () => {
    const { fetcher, calls } = queued([running({ state: "done" })])
    const onSettled = vi.fn()
    const { result } = renderHook(() =>
      useJob({ endpoint: "/jobs", fetcher, resume: running(), onSettled })
    )
    expect(result.current.state.phase).toBe("running")
    await tick(POLL_MS)
    expect(calls).toHaveLength(1)
    expect(onSettled).toHaveBeenCalledTimes(1)

    const quiet = vi.fn()
    renderHook(() =>
      useJob({
        endpoint: "/jobs",
        fetcher,
        resume: running({ state: "done" }),
        onSettled: quiet,
      })
    )
    await tick(POLL_MS)
    expect(quiet).not.toHaveBeenCalled()
  })

  it("stops polling on reset", async () => {
    const { fetcher, calls } = queued([running()])
    const { result } = renderHook(() => useJob({ endpoint: "/jobs", fetcher }))
    act(() => result.current.start(running()))
    act(() => result.current.reset())
    await tick(POLL_MS * 2)
    expect(calls).toEqual([])
    expect(result.current.state.phase).toBe("idle")
  })
})
