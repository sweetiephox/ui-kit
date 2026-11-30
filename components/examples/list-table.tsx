"use client"

import { useState } from "react"

import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Pager } from "@/components/kit/pager"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Time } from "@/components/kit/time"
import { useCursorPager } from "@/hooks/use-cursor-pager"
import { dur } from "@/lib/format"

type Job = {
  id: string
  name: string
  state: "done" | "failed" | "running"
  started: string
  seconds: number
}

const JOB_STATES = defineStatuses({
  done: { tone: "ok", label: "done" },
  failed: { tone: "danger", label: "failed" },
  running: { tone: "info", label: "running", busy: true },
})

// A server page of 3 out of 7, as `GET /api/jobs?sort=-started&cursor=…` returns it.
const PAGES: Record<string, { items: Job[]; next: string | null }> = {
  first: {
    next: "c2",
    items: [
      {
        id: "j7",
        name: "nightly-backup",
        state: "running",
        started: "2026-11-18T10:02:00Z",
        seconds: 1080,
      },
      {
        id: "j6",
        name: "catalogue-sync",
        state: "failed",
        started: "2026-11-18T09:30:00Z",
        seconds: 252,
      },
      {
        id: "j5",
        name: "invoice-export",
        state: "done",
        started: "2026-11-18T09:00:00Z",
        seconds: 75,
      },
    ],
  },
  c2: {
    next: null,
    items: [
      {
        id: "j4",
        name: "cleanup",
        state: "done",
        started: "2026-11-18T08:00:00Z",
        seconds: 31,
      },
      {
        id: "j3",
        name: "nightly-backup",
        state: "done",
        started: "2026-11-17T10:00:00Z",
        seconds: 1140,
      },
    ],
  },
}

const columns: ListColumn<Job>[] = [
  {
    id: "name",
    header: "Job",
    cell: (job) => <span className="font-mono text-xs">{job.name}</span>,
  },
  {
    id: "state",
    header: "State",
    cell: (job) => <StatusBadge look={JOB_STATES[job.state]} />,
  },
  {
    id: "started",
    header: "Started",
    sort: "started",
    sortFirst: "desc",
    cell: (job) => <Time iso={job.started} />,
  },
  {
    id: "took",
    header: "Took",
    align: "end",
    className: "hidden sm:table-cell",
    cell: (job) => dur(job.seconds),
  },
]

export function ListTableExample() {
  const [sort, setSort] = useState("-started")
  const pager = useCursorPager(sort)
  const page = PAGES[pager.cursor ?? "first"]
  return (
    <ListTable
      label="Jobs"
      columns={columns}
      rows={page.items}
      getRowId={(job) => job.id}
      rowHref={(job) => `#job-${job.id}`}
      rowLabel={(job) => `Open ${job.name}`}
      sort={sort}
      onSortChange={setSort}
      empty={<NoMatches what="jobs" />}
      // Phones: two-line rows instead of a table that scrolls sideways.
      mobileRow={(job) => (
        <>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span className="truncate font-mono text-xs">{job.name}</span>
            <StatusBadge look={JOB_STATES[job.state]} />
          </span>
          <span className="flex justify-between gap-2 text-xs text-muted-foreground">
            <Time iso={job.started} />
            <span className="tabular-nums">{dur(job.seconds)}</span>
          </span>
        </>
      )}
      footer={
        <Pager
          total={5}
          offset={pager.offset}
          count={page.items.length}
          hasPrev={pager.hasPrev}
          hasNext={!!page.next}
          onPrev={pager.prev}
          onNext={() => pager.next(page.next, page.items.length)}
        />
      }
    />
  )
}
