"use client"

import { useState } from "react"

import { DayPicker, WeekGrid } from "@/components/kit/week-grid"
import { weekOf, type ScheduleItem } from "@/lib/schedule"

const NOW = "2026-11-18T10:20:00Z"

const JOBS: ScheduleItem[] = [
  { id: "backup", label: "Nightly backup", cron: "0 2 * * *", weight: 4 },
  { id: "sync", label: "Catalogue sync", cron: "*/30 8-19 * * 1-5" },
  { id: "digest", label: "Weekly digest", cron: "0 9 * * 1", weight: 12 },
  { id: "cleanup", label: "Temp cleanup", cron: "15 */6 * * *" },
]

export function WeekGridExample() {
  const days = weekOf(JOBS, "2026-11-16")
  const [day, setDay] = useState(NOW.slice(0, 10))
  const [hour, setHour] = useState<number | null>(null)
  return (
    <div className="grid gap-4">
      <WeekGrid
        days={days}
        unit="runs"
        now={NOW}
        selectedDay={day}
        selectedHour={hour}
        onPick={(d, h) => {
          setDay(d)
          setHour(h)
        }}
        className="max-sm:hidden"
      />
      <div className="sm:hidden">
        <DayPicker days={days} selectedDay={day} now={NOW} onPick={setDay} />
      </div>
    </div>
  )
}
