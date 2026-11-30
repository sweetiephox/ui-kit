import { RelativeTime, Time } from "@/components/kit/time"

// "now" comes from PanelProvider (the server's clock), never the browser's.
export function TimeExample() {
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
      <dt className="text-muted-foreground">slot</dt>
      <dd>
        <Time iso="2026-11-18T09:05:00Z" />
      </dd>
      <dt className="text-muted-foreground">day</dt>
      <dd>
        <Time iso="2026-11-18T09:05:00Z" mode="day" />
      </dd>
      <dt className="text-muted-foreground">stamp, minute</dt>
      <dd>
        <Time iso="2026-11-18T09:05:00Z" mode="stamp" precision="minute" />
      </dd>
      <dt className="text-muted-foreground">ago</dt>
      <dd>
        <RelativeTime iso="2026-11-18T09:05:00Z" />
      </dd>
      <dt className="text-muted-foreground">missing</dt>
      <dd>
        <Time iso={null} />
      </dd>
    </dl>
  )
}
