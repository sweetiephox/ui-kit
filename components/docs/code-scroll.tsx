"use client"

import { useLayoutEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

type Fade = "none" | "top" | "bottom" | "both"

/**
 * The scrolling body of a docs code block: a named, focusable region that
 * fades its top or bottom edge while more code is hidden there (DESIGN.md §5
 * Scale). The fade stops above a horizontal scrollbar, so the bar stays
 * visible, and the cap grows by the bar's height, so the last visible line
 * still ends on a line boundary.
 */
export function CodeScroll({
  label,
  className,
  html,
}: {
  label: string
  className?: string
  /** Shiki's highlighted HTML (built on the server from the repo's own code). */
  html: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [fade, setFade] = useState<Fade>("none")
  const [bar, setBar] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const more = el.scrollHeight - el.clientHeight > 1
      const top = more && el.scrollTop > 1
      const bottom =
        more && el.scrollTop + el.clientHeight < el.scrollHeight - 1
      setFade(top && bottom ? "both" : top ? "top" : bottom ? "bottom" : "none")
      // A classic (non-overlay) horizontal scrollbar's height; 0 otherwise.
      setBar(Math.max(0, el.offsetHeight - el.clientHeight - 2))
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    if (typeof ResizeObserver === "undefined")
      return () => el.removeEventListener("scroll", update)
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [])
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="region"
      aria-label={label}
      translate="no"
      data-fade={fade}
      style={{ "--code-bar": `${bar}px` } as React.CSSProperties}
      className={cn("code-block", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
