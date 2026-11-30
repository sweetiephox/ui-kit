import { KeyValueGrid } from "@/components/kit/key-value-grid"

const ARGS = {
  mode: "full",
  limit: 500,
  dry_run: false,
  regions: ["eu-west", "us-east"],
  retry: { max: 3 },
}

export function KeyValueGridExample() {
  return (
    <div className="grid gap-4">
      <KeyValueGrid
        values={ARGS}
        order={["mode", "limit"]}
        labels={{ dry_run: "Dry run", regions: "Regions", retry: "Retry" }}
        compare={{ ...ARGS, limit: 100 }}
        raw={ARGS}
      />
      <KeyValueGrid values={ARGS} order={["mode", "limit"]} inline />
    </div>
  )
}
