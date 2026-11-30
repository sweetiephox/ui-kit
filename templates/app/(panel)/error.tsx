"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

import { ErrorState } from "@/components/kit/states"

/**
 * A page that failed to render (DESIGN.md › 14 States). In a panel that is
 * almost always the backend: plain copy, never React's own message, and a
 * Retry that fetches the page again. `reset()` alone only re-renders on the
 * client, so a server render that failed would fail again without a request.
 * The digest names the server log line.
 */
export default function PanelError({
  error,
  reset,
}: {
  /** Anything thrown; a Server Component's error carries a `digest`. */
  error: unknown
  reset: () => void
}) {
  const digest =
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : null
  const router = useRouter()
  const [retrying, startTransition] = useTransition()
  return (
    <ErrorState
      title="Couldn’t load this page"
      error={error}
      reference={digest}
      retrying={retrying}
      onRetry={() =>
        startTransition(() => {
          router.refresh()
          reset()
        })
      }
    />
  )
}
