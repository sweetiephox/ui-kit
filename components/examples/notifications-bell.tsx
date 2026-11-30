"use client"

import { useState } from "react"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  TriangleAlertIcon,
} from "lucide-react"

import {
  NotificationsBell,
  type Notification,
} from "@/components/kit/notifications-bell"

const NOW = "2026-11-21T10:00:00Z"

const SAMPLE: Notification[] = [
  {
    id: 1,
    title: "lon-edge-02 went down",
    body: "No answer to health checks; its sessions moved to lon-edge-01.",
    read: false,
    at: "2026-11-21T09:52:00Z",
    icon: CircleAlertIcon,
    href: "/demo/nodes/lon-edge-02",
    hrefLabel: "Open node",
  },
  {
    id: 2,
    title: "fra-edge-07 degraded",
    body: "Handshake p95 above 250 ms for 10 minutes.",
    read: false,
    at: "2026-11-21T08:10:00Z",
    icon: TriangleAlertIcon,
    href: "/demo/nodes/fra-edge-07",
    hrefLabel: "Open node",
  },
  {
    id: 3,
    title: "ams-edge-04 is back in service",
    read: true,
    at: "2026-11-20T17:30:00Z",
    icon: CircleCheckIcon,
  },
]

export function NotificationsBellExample() {
  const [items, setItems] = useState(SAMPLE)
  const unread = items.filter((item) => !item.read).length
  return (
    <NotificationsBell
      label="Fleet alerts"
      items={items}
      unread={unread}
      now={NOW}
      onMarkRead={(item, read) =>
        setItems((all) =>
          all.map((one) => (one.id === item.id ? { ...one, read } : one))
        )
      }
      onMarkAllRead={() =>
        setItems((all) => all.map((one) => ({ ...one, read: true })))
      }
    />
  )
}
