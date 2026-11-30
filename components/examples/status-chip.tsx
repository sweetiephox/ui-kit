"use client"

import { useState } from "react"
import { RefreshCwIcon } from "lucide-react"

import { StatusChip } from "@/components/kit/status-chip"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export function StatusChipExample() {
  const [syncing, setSyncing] = useState(false)
  return (
    <StatusChip
      tone={syncing ? "info" : "ok"}
      busy={syncing}
      label={syncing ? "Syncing" : "Synced"}
      detail={syncing ? "· step 2/5" : "09:40 UTC"}
      title="Catalogue sync"
      description="The catalogue is re-read from the source every hour."
      actions={
        <Button
          variant="outline"
          size="sm"
          disabled={syncing}
          onClick={() => {
            setSyncing(true)
            setTimeout(() => setSyncing(false), 2000)
          }}
        >
          {syncing ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <RefreshCwIcon data-icon="inline-start" aria-hidden />
          )}
          {syncing ? "Syncing…" : "Sync now"}
        </Button>
      }
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        Last complete sync 2026-11-21 09:40Z, 1,204 records, 3 changed.
      </p>
    </StatusChip>
  )
}
