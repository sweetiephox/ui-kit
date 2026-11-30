"use client"

import { useSyncExternalStore } from "react"

import { demoApi } from "@/lib/demo-api"
import { num } from "@/lib/format"

/** The list that reproduces the badge's count. */
export const ATTENTION_HREF = "/demo/nodes?attention=1"
export const ATTENTION_POLL_MS = 30_000

/**
 * The sidebar's "need attention" count, live: one poll of
 * `GET /nodes?attention=1&limit=1` (its `total`, the same number as the
 * overview's `attentionTotal`) shared by every reader, paused while the
 * tab is hidden. A failed poll keeps the last count.
 */
const store = {
  total: null as number | null,
  listeners: new Set<() => void>(),
  timer: 0,
  abort: null as AbortController | null,
}

/** Count again now: call after a write that may change it (drain, delete). */
export async function refreshAttention() {
  store.abort?.abort()
  const abort = new AbortController()
  store.abort = abort
  try {
    const page = await demoApi.nodes(
      { attention: "1", limit: "1" },
      { signal: abort.signal }
    )
    if (page.total !== store.total) {
      store.total = page.total
      store.listeners.forEach((listener) => listener())
    }
  } catch {
    // Keep the last count: the badge is a hint, the list is the truth.
  }
}

function onVisibility() {
  if (!document.hidden) void refreshAttention()
}

function subscribe(listener: () => void) {
  store.listeners.add(listener)
  if (store.listeners.size === 1) {
    void refreshAttention()
    store.timer = window.setInterval(() => {
      if (!document.hidden) void refreshAttention()
    }, ATTENTION_POLL_MS)
    document.addEventListener("visibilitychange", onVisibility)
  }
  return () => {
    store.listeners.delete(listener)
    if (store.listeners.size) return
    window.clearInterval(store.timer)
    document.removeEventListener("visibilitychange", onVisibility)
    store.abort?.abort()
  }
}

/** The live count; `initial` (the server's) until the first answer. */
export function useAttentionTotal(initial: number): number {
  const live = useSyncExternalStore(
    subscribe,
    () => store.total,
    () => null
  )
  return live ?? initial
}

/** The badge's number; nothing when no node needs attention. */
export function AttentionCount({ initial }: { initial: number }) {
  const total = useAttentionTotal(initial)
  return total ? num(total) : null
}

/** The badge's words: "32 need attention" (screen readers, the rail's tooltip). */
export function AttentionLabel({ initial }: { initial: number }) {
  const total = useAttentionTotal(initial)
  if (!total) return "nothing needs attention"
  return `${num(total)} ${total === 1 ? "needs" : "need"} attention`
}
