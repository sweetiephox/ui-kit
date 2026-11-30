"use client"

import { PlayIcon } from "lucide-react"

import { JobProgress } from "@/components/kit/job-progress"
import { Button } from "@/components/ui/button"
import { useJob, type Job } from "@/lib/job"

// Stands in for the backend: a real panel passes no fetcher (the default
// `request` reads GET /api/jobs/{id}) and starts from the 202's `{ job }`.
let polls = 0
async function fakeFetcher<T>(): Promise<T> {
  polls += 1
  const done = Math.min(polls * 20, 100)
  const job: Job = {
    id: 1,
    state: done >= 100 ? "done" : "running",
    progress: { done, total: 100 },
  }
  return job as T
}

export function JobProgressExample() {
  const job = useJob({ endpoint: "/jobs", fetcher: fakeFetcher, pollMs: 600 })
  const busy = job.state.phase === "running"
  return (
    <div className="grid max-w-md gap-3">
      <Button
        variant="outline"
        className="justify-self-start"
        disabled={busy}
        onClick={() => {
          polls = 0
          job.start({
            id: 1,
            state: "queued",
            progress: { done: 0, total: 100 },
          })
        }}
      >
        <PlayIcon data-icon="inline-start" aria-hidden />
        Rebuild index
      </Button>
      <JobProgress state={job.state} noun="Rebuild">
        <p className="text-muted-foreground">1,204 records reindexed.</p>
      </JobProgress>
    </div>
  )
}
