"use client"

import { useEffect, useRef, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Freshness } from "@/components/kit/freshness"
import { usePoll } from "@/hooks/use-poll"

/** A refresh that hasn't landed by then counts as failed (it may still land). */
const GIVE_UP_MS = 20_000

/**
 * Freshness for a Server Component page: the page rendered the data, so a
 * refresh is `router.refresh()` (the server renders again, client state
 * stays). Every 30 s, paused in a hidden tab like any usePoll.
 *
 * The age counts from when a refresh *landed*, never from when it was asked
 * for: the refresh runs in a transition and the poll waits for it. One that
 * hasn't landed in 20 s shows "update failed · 2m old". (A server render
 * that throws is the route's error.tsx, which replaces the page.)
 */
export function PageFreshness({ every = 30_000 }: { every?: number }) {
  const router = useRouter()
  const [refreshing, startTransition] = useTransition()
  const first = useRef(true)
  const landed = useRef<(() => void) | null>(null)

  // The transition ends when the new render has committed.
  useEffect(() => {
    if (!refreshing && landed.current) {
      landed.current()
      landed.current = null
    }
  }, [refreshing])

  const poll = usePoll(
    async (signal) => {
      // The first answer is the render this page arrived with.
      if (first.current) {
        first.current = false
        return
      }
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("The page didn’t refresh.")),
          GIVE_UP_MS
        )
        signal.addEventListener("abort", () => clearTimeout(timer))
        landed.current = () => {
          clearTimeout(timer)
          resolve()
        }
        startTransition(() => router.refresh())
      })
    },
    { every }
  )
  return (
    <Freshness
      updatedAt={poll.updatedAt}
      loading={poll.loading}
      error={poll.error}
      onRefresh={poll.reload}
    />
  )
}
