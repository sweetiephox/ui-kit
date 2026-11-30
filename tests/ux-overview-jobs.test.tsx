import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { JobProgress } from "@/components/kit/job-progress"
import { ApiError, type Fetcher } from "@/lib/api"
import {
  isCancelled,
  jobReducer,
  MAX_MISSES,
  pollDelay,
  POLL_MS,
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

const idle: JobState = { phase: "idle" }

describe("cancelled jobs", () => {
  it("reads state 'cancelled' and the failed + cancelled shape alike", () => {
    expect(isCancelled(running({ state: "cancelled" }))).toBe(true)
    expect(isCancelled(running({ state: "failed", cancelled: true }))).toBe(
      true
    )
    expect(isCancelled(running({ state: "failed" }))).toBe(false)
    const started = jobReducer(idle, { type: "started", job: running() })
    for (const job of [
      running({ state: "cancelled" }),
      running({
        state: "failed",
        cancelled: true,
        progress: { error: "Cancelled." },
      }),
    ])
      expect(jobReducer(started, { type: "polled", job }).phase).toBe(
        "cancelled"
      )
  })

  it("backs off while polls fail, up to the slow pace", () => {
    expect(pollDelay(0, POLL_MS, SLOW_POLL_MS)).toBe(POLL_MS)
    expect(pollDelay(1, POLL_MS, SLOW_POLL_MS)).toBe(POLL_MS * 2)
    expect(pollDelay(40, POLL_MS, SLOW_POLL_MS)).toBe(SLOW_POLL_MS)
  })
})

describe("useJob cancel and check", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const tick = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms)
    })

  it("has no cancel unless one is passed", () => {
    const fetcher = vi.fn() as unknown as Fetcher
    const { result } = renderHook(() => useJob({ endpoint: "/jobs", fetcher }))
    expect(result.current.cancel).toBeUndefined()
  })

  it("settles on the job the cancel answers with, and calls onSettled", async () => {
    const fetcher = vi.fn(async () => running()) as unknown as Fetcher
    const cancel = vi.fn(async (job: Job) => ({
      job: { ...job, state: "failed" as const, cancelled: true },
    }))
    const onSettled = vi.fn()
    const { result } = renderHook(() =>
      useJob<Job>({ endpoint: "/jobs", fetcher, cancel, onSettled })
    )
    act(() => result.current.start(running()))
    await act(async () => {
      await result.current.cancel?.()
    })
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }))
    expect(result.current.state.phase).toBe("cancelled")
    expect(onSettled).toHaveBeenCalledTimes(1)
    expect(result.current.cancelling).toBe(false)
  })

  it("polls at once when the cancel is refused with 409 (already finished)", async () => {
    const fetcher = vi.fn(async () =>
      running({ state: "done" })
    ) as unknown as Fetcher
    const cancel = vi.fn(async () => {
      throw new ApiError(409, "This rollout has already finished.")
    })
    const { result } = renderHook(() =>
      useJob<Job>({ endpoint: "/jobs", fetcher, cancel })
    )
    act(() => result.current.start(running()))
    await act(async () => {
      await result.current.cancel?.()
    })
    await tick(0)
    expect(result.current.state.phase).toBe("done")
  })

  it("throws any other cancel error to the caller", async () => {
    const fetcher = vi.fn(async () => running()) as unknown as Fetcher
    const cancel = vi.fn(async () => {
      throw new ApiError(500, "boom")
    })
    const { result } = renderHook(() =>
      useJob<Job>({ endpoint: "/jobs", fetcher, cancel })
    )
    act(() => result.current.start(running()))
    await expect(
      act(async () => {
        await result.current.cancel?.()
      })
    ).rejects.toThrow("boom")
    expect(result.current.state.phase).toBe("running")
  })

  it("check() polls now instead of waiting out the backoff", async () => {
    const answers: Array<Job | Error> = [
      new ApiError(503, "Service Unavailable"),
      running({ state: "done" }),
    ]
    const fetcher = vi.fn(async () => {
      const next = answers.shift()!
      if (next instanceof Error) throw next
      return next
    }) as unknown as Fetcher
    const { result } = renderHook(() => useJob({ endpoint: "/jobs", fetcher }))
    act(() => result.current.start(running()))
    await tick(POLL_MS)
    expect(result.current.state).toMatchObject({ phase: "running", misses: 1 })
    act(() => result.current.check())
    await tick(0)
    expect(result.current.state.phase).toBe("done")
  })
})

describe("JobProgress", () => {
  const reconnecting = (misses: number): JobState => ({
    phase: "running",
    job: running(),
    misses,
    seq: misses,
    lastError: "Service Unavailable",
  })

  it("says 'status unknown, reconnecting' after a missed poll, never 'failed'", () => {
    const onCheck = vi.fn()
    render(
      <JobProgress state={reconnecting(1)} noun="Rollout" onCheck={onCheck} />
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      "Rollout: status unknown, reconnecting…"
    )
    expect(screen.getByRole("status")).not.toHaveTextContent(/failed/i)
    fireEvent.click(screen.getByRole("button", { name: "Check again" }))
    expect(onCheck).toHaveBeenCalledTimes(1)
  })

  it("names the error once the server has missed MAX_MISSES checks", () => {
    render(<JobProgress state={reconnecting(MAX_MISSES)} noun="Rollout" />)
    expect(screen.getByRole("status")).toHaveTextContent(
      /hasn’t answered 5 checks in a row \(Service Unavailable\); the job may still be running/
    )
  })

  it("shows no Check again while polls answer", () => {
    render(
      <JobProgress
        state={{ phase: "running", job: running(), misses: 0, seq: 1 }}
        noun="Rollout"
        onCheck={() => {}}
      />
    )
    expect(screen.queryByRole("button", { name: "Check again" })).toBeNull()
  })

  it("asks before Stop, then cancels", async () => {
    const onCancel = vi.fn(async () => {})
    render(
      <JobProgress
        state={{ phase: "running", job: running(), misses: 0, seq: 1 }}
        noun="Rollout"
        onCancel={onCancel}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Stop" }))
    expect(onCancel).not.toHaveBeenCalled()
    const confirm = await screen.findByRole("button", { name: "Stop rollout" })
    await act(async () => {
      fireEvent.click(confirm)
    })
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it("says cancelled, with the share reached", () => {
    render(
      <JobProgress
        state={{
          phase: "cancelled",
          job: running({ state: "failed", cancelled: true }),
        }}
        noun="Rollout"
      />
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      "Rollout cancelled at 25%."
    )
  })

  it("gives the status line an id a page can focus", () => {
    render(
      <JobProgress
        state={{ phase: "running", job: running(), misses: 0, seq: 1 }}
        noun="Rollout"
        statusId="job-status"
      />
    )
    const status = screen.getByRole("status")
    expect(status.id).toBe("job-status")
    status.focus()
    expect(document.activeElement).toBe(status)
  })

  it("moves focus to the status when Check again goes away", () => {
    const { rerender } = render(
      <JobProgress state={reconnecting(1)} noun="Rollout" onCheck={() => {}} />
    )
    const button = screen.getByRole("button", { name: "Check again" })
    button.focus()
    rerender(
      <JobProgress
        state={{ phase: "running", job: running(), misses: 0, seq: 3 }}
        noun="Rollout"
        onCheck={() => {}}
      />
    )
    expect(document.activeElement).toBe(screen.getByRole("status"))
  })
})
