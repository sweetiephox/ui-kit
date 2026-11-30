"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { DayTimeline, FireLegend } from "@/components/kit/day-timeline"
import {
  expandDay,
  hourRange,
  minuteOfDay,
  nowMinute,
  type Fire,
  type ScheduleItem,
} from "@/lib/schedule"

const NOW = "2026-11-18T10:20:00Z"
const DAY = NOW.slice(0, 10)

const JOBS: ScheduleItem[] = [
  { id: "backup", label: "Nightly backup", cron: "0 2 * * *", weight: 4 },
  { id: "sync", label: "Catalogue sync", cron: "*/30 8-19 * * 1-5" },
  { id: "cleanup", label: "Temp cleanup", cron: "15 */6 * * *" },
  {
    id: "export",
    label: "Partner export",
    at: ["2026-11-18T07:40:00Z", "2026-11-18T16:05:00Z"],
    detail: "two one-off runs",
  },
]

/** Today's fires with an outcome: past ones ran (one missed), later ones wait. */
const FIRES: Fire[] = expandDay(JOBS, DAY).map((fire) => {
  if (minuteOfDay(fire.at) > minuteOfDay(NOW))
    return { ...fire, tone: "info", status: "pending" }
  if (fire.itemId === "cleanup" && fire.at.includes("T06:"))
    return { ...fire, tone: "danger", status: "missed" }
  return { ...fire, tone: "ok", status: "ran" }
})

export function DayTimelineExample() {
  const [hour, setHour] = useState<number | null>(null)
  return (
    <div className="grid gap-3">
      {hour !== null ? (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setHour(null)}
        >
          Whole day
        </Button>
      ) : null}
      <DayTimeline
        items={JOBS}
        fires={FIRES}
        range={hourRange(hour)}
        nowMin={nowMinute(NOW, DAY)}
        onPickHour={setHour}
        weightLabel="Runs"
      />
      <FireLegend
        items={[
          { tone: "ok", label: "Ran" },
          { tone: "danger", label: "Missed" },
          { tone: "info", label: "Pending" },
        ]}
      />
    </div>
  )
}
