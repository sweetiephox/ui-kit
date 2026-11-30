import { Meter } from "@/components/kit/meter"
import { CONCURRENCY } from "@/lib/demo-data"
import { percent } from "@/lib/format"

export function MetersExample() {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {CONCURRENCY.map((slot) => (
        <Meter
          key={slot.label}
          label={slot.label}
          value={slot.value}
          max={slot.max}
          warnAt={0.9}
        />
      ))}
      <Meter
        label="Probe pass rate"
        value={0.87}
        max={1}
        format={(n) => percent(n, 0)}
        note="Share of the last 36 probes that passed, fleet-wide"
      />
    </div>
  )
}
