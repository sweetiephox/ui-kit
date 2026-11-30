"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  BellDotIcon,
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  CircleAlertIcon,
  RefreshCwIcon,
  type LucideIcon,
} from "lucide-react"

import { FadeScroll } from "@/components/kit/capped-list"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { ago, fullStamp } from "@/lib/format"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

export type Notification = {
  id: string | number
  /** One line, clamped to three. */
  title: string
  /** A detail line under the title, muted, clamped to two. */
  body?: string
  read: boolean
  /** ISO time; shown as "4m ago" when the bell has `now`, else a UTC stamp. */
  at?: string
  icon?: LucideIcon
  /** "Open" button under the line: where the change is. Same-origin paths
   *  only (`safeHref`); any other href shows no button. */
  href?: string
  hrefLabel?: string
}

/**
 * The header bell: an unread dot on the icon, and a popover with the latest
 * notifications, unread first. Read / unread is explicit (each row's button,
 * "Mark all read"); opening a row's link only navigates. Props-driven: the
 * panel fetches `items` (e.g. on `onOpenChange(true)`) and owns read state.
 */
export function NotificationsBell({
  items,
  unread,
  error,
  onRetry,
  onMarkRead,
  markUnread = true,
  onMarkAllRead,
  onOpenChange,
  allHref,
  allLabel = "All notifications",
  label = "Notifications",
  empty = "Nothing yet.",
  now,
}: {
  /** null while the first load runs. */
  items: readonly Notification[] | null
  unread: number
  error?: string | null
  onRetry?: () => void
  onMarkRead?: (item: Notification, read: boolean) => void
  /**
   * Offer "Mark unread" on read rows (default). False when the backend can
   * only mark read: read rows then show no button.
   */
  markUnread?: boolean
  onMarkAllRead?: () => void
  onOpenChange?: (open: boolean) => void
  /** The full list's page. */
  allHref?: string
  allLabel?: string
  /** The bell's noun ("Updates", "Alerts"). */
  label?: string
  empty?: React.ReactNode
  /** The wall clock (useLive / a poll's time) for relative times; never Date.now() in render. */
  now?: string | number | null
}) {
  const [open, setOpen] = useState(false)
  const change = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  // Unread first, then the caller's order (newest first) inside each.
  const sorted = items
    ? items.toSorted((a, b) => Number(a.read) - Number(b.read))
    : null

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={
              unread ? `${label}: ${unread} unread` : `${label}: nothing unread`
            }
          />
        }
      >
        <BellIcon aria-hidden />
        {/* The unread dot (the accent), inside the button's edge; the count
            is in the label and the panel. */}
        {unread ? (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-background"
          />
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <p className="text-sm font-medium">
            {label}
            <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
              {unread ? `${unread} unread` : "all read"}
            </span>
          </p>
          {onMarkAllRead ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onMarkAllRead}
              disabled={!unread}
            >
              <CheckCheckIcon data-icon="inline-start" aria-hidden />
              Mark all read
            </Button>
          ) : null}
        </div>
        {/* Bounded, focusable, named; fades the edge where more is hidden. */}
        <FadeScroll
          contain
          label={`Latest ${label.toLowerCase()}`}
          className="max-h-[min(26rem,60dvh)] min-h-48 min-w-0 rounded-none"
        >
          {sorted === null ? (
            <div
              className="grid gap-2 p-3"
              role="status"
              aria-busy="true"
              aria-label={`Loading ${label.toLowerCase()}…`}
            >
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : error && !sorted.length ? (
            <div role="alert" className="grid justify-items-start gap-2 p-3">
              <p className="flex items-start gap-2 text-sm text-danger-fg">
                <CircleAlertIcon
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                {error}
              </p>
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCwIcon data-icon="inline-start" aria-hidden />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : !sorted.length ? (
            <div className="px-3 py-6 text-sm text-muted-foreground">
              {empty}
            </div>
          ) : (
            <ul className="divide-y">
              {sorted.map((item) => {
                const isUnread = !item.read
                const Icon = item.icon ?? BellIcon
                const href = safeHref(item.href)
                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-2.5 px-3 py-2.5"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-md",
                        isUnread
                          ? "bg-primary/15 text-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <div className="grid min-w-0 flex-1 justify-items-start gap-1">
                      <p
                        title={item.title}
                        className={cn(
                          "line-clamp-3 text-sm leading-snug [overflow-wrap:anywhere]",
                          isUnread && "font-medium"
                        )}
                      >
                        {isUnread ? (
                          <span className="sr-only">Unread: </span>
                        ) : null}
                        {item.title}
                      </p>
                      {item.body ? (
                        <p className="line-clamp-2 text-xs [overflow-wrap:anywhere] text-muted-foreground">
                          {item.body}
                        </p>
                      ) : null}
                      {item.at ? (
                        <time
                          dateTime={item.at}
                          title={fullStamp(item.at)}
                          className="text-xs text-muted-foreground tabular-nums"
                        >
                          {now
                            ? ago(item.at, now)
                            : fullStamp(item.at, "minute")}
                        </time>
                      ) : null}
                      {href ? (
                        <Button
                          variant="outline"
                          size="xs"
                          nativeButton={false}
                          render={
                            <Link href={href} onClick={() => change(false)} />
                          }
                        >
                          {item.hrefLabel ?? "Open"}
                        </Button>
                      ) : null}
                    </div>
                    {onMarkRead && (isUnread || markUnread) ? (
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="shrink-0"
                        data-mark-read={isUnread ? "" : undefined}
                        onClick={(event) => {
                          // A read row loses its button when unread can't
                          // be set back: hand focus to the next unread
                          // row's button, else the scrolling list.
                          if (isUnread && !markUnread) {
                            const list = event.currentTarget.closest("ul")
                            const others = Array.from(
                              list?.querySelectorAll<HTMLElement>(
                                "[data-mark-read]"
                              ) ?? []
                            ).filter((el) => el !== event.currentTarget)
                            const next =
                              others[0] ??
                              list?.parentElement?.closest<HTMLElement>(
                                "[tabindex]"
                              )
                            next?.focus()
                          }
                          onMarkRead(item, isUnread)
                        }}
                        aria-label={isUnread ? "Mark read" : "Mark unread"}
                        title={isUnread ? "Mark read" : "Mark unread"}
                      >
                        {isUnread ? (
                          <CheckIcon aria-hidden />
                        ) : (
                          <BellDotIcon aria-hidden />
                        )}
                      </Button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </FadeScroll>
        {allHref ? (
          <div className="border-t p-1.5">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center"
              nativeButton={false}
              render={<Link href={allHref} onClick={() => change(false)} />}
            >
              {allLabel}
              <ArrowRightIcon data-icon="inline-end" aria-hidden />
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
