import { BarList } from "@/components/kit/bar-list"
import { dur } from "@/lib/format"

const STEPS = [
  { name: "Fetch", seconds: 812 },
  { name: "Parse", seconds: 304 },
  { name: "Validate", seconds: 96 },
  { name: "Upload", seconds: 41 },
  { name: "Notify", seconds: 2 },
]

export function BarListExample() {
  const max = Math.max(...STEPS.map((s) => s.seconds))
  return (
    <div className="grid max-w-xl gap-3">
      <h3 id="bar-list-steps" className="text-sm font-medium">
        Time per step
      </h3>
      <BarList
        labelledBy="bar-list-steps"
        bars={STEPS.map((s) => ({
          key: s.name,
          label: s.name,
          share: s.seconds / max,
          value: dur(s.seconds),
        }))}
      />
    </div>
  )
}
