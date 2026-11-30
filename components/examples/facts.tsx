import { Facts } from "@/components/kit/facts"
import { Time } from "@/components/kit/time"
import { money } from "@/lib/format"

export function FactsExample() {
  return (
    <Facts
      items={[
        { label: "Created", value: <Time iso="2026-09-02T08:15:00Z" /> },
        { label: "Seats", value: "18 of 25", hint: "7 free" },
        { label: "Region", value: "EU West" },
        { label: "Last invoice", value: money(1240.5) },
      ]}
    />
  )
}
