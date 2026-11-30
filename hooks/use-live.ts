"use client"

import { useState } from "react"

import { usePoll, type PollState } from "@/hooks/use-poll"

/**
 * usePoll seeded with the payload the Server Component already fetched, so
 * first paint has data and a refresh never shows a skeleton. The seed is used
 * only while `key` is still the key it was fetched for (`initialKey`,
 * defaults to the first key), and only until the first answer has arrived:
 * a filter change waits for its own answer, and switching back to the first
 * key later never brings the page-load data back as if it were current.
 *
 * Seeded with `initialAt` (when the server read it: `withReadTime` in lib/server-api),
 * the first client fetch waits `every` only while the seed is younger than
 * SEED_FRESH_MS: a page load reads the backend once, not twice, but a seed Next brings
 * back from its client cache (browser back/forward) is read again at once and shown
 * with its own age. Without `initialAt` the first fetch runs on mount.
 * While seeded, `updatedAt` is `initialAt` (never later than the mount).
 *
 *   const live = useLive((signal) => api.overview(region, { signal }),
 *                        { every: 30_000, key: region, initial: overview, initialAt })
 */
/** A seed read longer ago than this is read again on mount. */
export const SEED_FRESH_MS = 5_000

export function useLive<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  {
    every = 0,
    key = "",
    initial,
    initialKey,
    initialAt,
  }: {
    every?: number
    key?: string
    initial?: T
    initialKey?: string
    /** When the server read `initial` (epoch ms): `withReadTime`. */
    initialAt?: number
  } = {}
): PollState<T> & { seeded: boolean } {
  // when the page mounted: a seed read just before it is fresh, one from Next's client
  // cache (back/forward) or from a server whose clock is ahead is not
  // decided once, on mount: a later render never turns the skipped first read back on
  const [mountedAt] = useState(() => Date.now())
  const [readAt] = useState(initialAt)
  const [young] = useState(() => {
    const age = readAt === undefined ? undefined : mountedAt - readAt
    return age !== undefined && age >= 0 && age < SEED_FRESH_MS
  })
  const poll = usePoll(fetcher, {
    every,
    key,
    // only a young seed that fits the current key stands in for the first read
    delayFirst:
      initial !== undefined &&
      young &&
      (initialKey === undefined || initialKey === key),
    // a seed on screen is replaced like a refresh, never held as a skeleton
    showing:
      initial !== undefined && (initialKey === undefined || initialKey === key),
  })
  const [firstKey] = useState(key)
  // how old the seed is, for Freshness: its read time, never after the mount
  const seededAt = Math.min(readAt ?? mountedAt, mountedAt)
  const seedKey = initialKey ?? firstKey
  // Once any answer has landed the seed is stale for good. State adjusted
  // during render (not a ref, which render must not read): React re-renders
  // at once with the new value.
  const [answered, setAnswered] = useState(false)
  if (!answered && poll.data !== undefined) setAnswered(true)
  const seeded =
    !answered &&
    poll.data === undefined &&
    initial !== undefined &&
    key === seedKey
  return {
    ...poll,
    data: seeded ? initial : poll.data,
    initial: seeded ? false : poll.initial,
    updatedAt: seeded ? (poll.updatedAt ?? seededAt) : poll.updatedAt,
    seeded,
  }
}
