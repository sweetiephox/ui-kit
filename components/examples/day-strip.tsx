import {
  DayAxis,
  DayStrip,
  DayStripLegend,
  type StripDay,
} from "@/components/kit/day-strip"
import { periodDays } from "@/lib/schedule"

const FROM = "2026-10-23"
const TO = "2026-11-21"

/** A month of daily checks: mostly passing, a few warnings, one failure, two gaps. */
const DAYS: StripDay[] = periodDays(FROM, TO).flatMap((day, i): StripDay[] => {
  if (i === 9 || i === 10) return []
  if (i === 17) return [{ day, tone: "danger", label: "Failed" }]
  if (i % 6 === 4) return [{ day, tone: "warn", label: "Slow" }]
  return [{ day, tone: "ok", label: "Passed" }]
})

export function DayStripExample() {
  return (
    <div className="grid max-w-md gap-2">
      <DayAxis from={FROM} to={TO} />
      <DayStrip
        days={DAYS}
        from={FROM}
        to={TO}
        size="md"
        className="[&>span]:max-w-none"
      />
      <DayStripLegend
        items={[
          { tone: "danger", label: "Failed" },
          { tone: "warn", label: "Slow" },
          { tone: "ok", label: "Passed" },
        ]}
      />
    </div>
  )
}
