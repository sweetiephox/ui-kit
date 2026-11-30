import { PageSkeleton } from "@/components/kit/states"

/** The group's fallback, shaped like the overview: header, stats, a list. */
export default function DemoLoading() {
  return <PageSkeleton actions stats filters={false} rows={4} />
}
