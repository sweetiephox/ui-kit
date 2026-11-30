"use client"

import { useState } from "react"
import {
  ArchiveRestoreIcon,
  BellIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react"

import {
  NotificationsBell,
  type Notification,
} from "@/components/kit/notifications-bell"
import { toast } from "@/components/ui/toast"
import { usePoll } from "@/hooks/use-poll"
import { demoApi, type DemoNotification } from "@/lib/demo-api"

const ICONS: Record<DemoNotification["tone"], LucideIcon> = {
  danger: CircleAlertIcon,
  warn: TriangleAlertIcon,
  ok: CircleCheckIcon,
  info: InfoIcon,
  neutral: BellIcon,
}

/**
 * The demo's header bell: fleet changes from GET /notifications (down,
 * degraded, recovered, drained, enrolled…), polled every 15 s and when it
 * opens. Each opens its node. The backend marks read only, so read rows
 * keep no "Mark unread".
 */
export function DemoBell() {
  const poll = usePoll((signal) => demoApi.notifications({ signal }), {
    every: 15_000,
  })
  // Ids marked read here and not yet confirmed by a poll: shown read at once.
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set())
  const page = poll.data
  const items: Notification[] | null = page
    ? page.items.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        read: item.read || marked.has(item.id),
        at: item.at,
        icon: item.kind === "restored" ? ArchiveRestoreIcon : ICONS[item.tone],
        href: item.href,
        hrefLabel: item.href === "/demo/nodes" ? "Open nodes" : "Open node",
      }))
    : null
  const unread = items ? items.filter((item) => !item.read).length : 0

  async function markRead(ids?: string[]) {
    const all = ids ?? page?.items.map((item) => item.id) ?? []
    setMarked((prev) => new Set([...prev, ...all]))
    try {
      await demoApi.markNotificationsRead(ids)
      poll.reload()
    } catch (error) {
      setMarked((prev) => new Set([...prev].filter((id) => !all.includes(id))))
      toast.add({
        title: "Couldn’t mark as read",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      })
    }
  }

  return (
    <NotificationsBell
      label="Fleet alerts"
      items={items}
      unread={unread}
      // Times are on the demo clock (the backend's `now`), never Date.now().
      now={page?.now}
      error={poll.error}
      onRetry={poll.reload}
      onOpenChange={(open) => {
        if (open) poll.reload()
      }}
      onMarkRead={(item, read) => {
        if (read) void markRead([String(item.id)])
      }}
      markUnread={false}
      onMarkAllRead={() => void markRead()}
      empty="No fleet changes yet."
    />
  )
}
