"use client"

import { ServerIcon, PlusIcon } from "lucide-react"

import { ListTable, type ListColumn } from "@/components/kit/list-table"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoMatches,
  PageSkeleton,
} from "@/components/kit/states"
import { Button } from "@/components/ui/button"

export function EmptyExample() {
  return (
    <EmptyState
      icon={ServerIcon}
      title="No nodes enrolled yet"
      description="Enrol a node and its probes start showing up here within ten minutes."
      action={
        <Button>
          <PlusIcon data-icon="inline-start" aria-hidden />
          Enrol node
        </Button>
      }
    />
  )
}

export function ErrorExample() {
  return (
    <ErrorState
      title="Couldn’t load probes"
      message="502 from the controller: upstream timed out. The table below is from 4 minutes ago."
      onRetry={() => {}}
    />
  )
}

export function SkeletonExample() {
  return <PageSkeleton rows={4} />
}

export function LoadingExample() {
  return <LoadingState label="Loading history…" />
}

type Probe = { id: string; target: string }

const PROBE_COLUMNS: ListColumn<Probe>[] = [
  { id: "target", header: "Target", cell: (probe) => probe.target },
]

/** Filters hid every row: the table's own empty row, centred, no header. */
export function NoMatchesExample() {
  return (
    <ListTable
      label="Probes"
      columns={PROBE_COLUMNS}
      rows={[]}
      getRowId={(probe) => probe.id}
      empty={<NoMatches what="probes" />}
    />
  )
}
