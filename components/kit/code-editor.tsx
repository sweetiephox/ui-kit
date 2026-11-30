"use client"

import dynamic from "next/dynamic"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import type { CodeLanguage, CompletionSource } from "./code-editor-impl"

export type { CodeLanguage, CompletionSource } from "./code-editor-impl"

/**
 * CodeMirror is ~150 kB gzipped: it loads only on the screens that render a
 * CodeEditor, in its own chunk, never in the shared bundle; each language's
 * grammar is a chunk of its own. The frame below already holds the editor's
 * final height; the loading state only fills it, so nothing under the editor
 * moves when CodeMirror arrives.
 */
const loading = () => (
  <div role="status" className="grid content-start gap-2 p-3">
    {/* A live region reads its contents, not its label. */}
    <span className="sr-only">Loading the editor…</span>
    <Skeleton className="h-3 w-2/3" />
    <Skeleton className="h-3 w-1/2" />
    <Skeleton className="h-3 w-3/5" />
  </div>
)

const Impl = {
  // Turbopack wants each call's options as a literal.
  python: dynamic(() => import("./code-editor-python"), {
    ssr: false,
    loading,
  }),
  json: dynamic(() => import("./code-editor-json"), { ssr: false, loading }),
} satisfies Record<CodeLanguage, unknown>

/** The editor's line box (code-editor-impl: 12px on a 20px line, 8px padding). */
const LINE_PX = 20
const PAD_PX = 16

/**
 * A framed code editor (CodeMirror 6), coloured from the panel's tokens.
 * `readOnly` for built-ins and published versions. In the editor Tab
 * indents; Esc then Tab moves focus on. ⌘S / Ctrl-S calls `onSave`.
 *
 *   <CodeEditor label="Transform" language="python" value={code} onChange={setCode} />
 */
export function CodeEditor({
  value,
  onChange,
  language = "python",
  readOnly = false,
  label,
  minHeight,
  onSave,
  completions,
  invalid = false,
  className,
}: {
  value: string
  onChange?: (value: string) => void
  language?: CodeLanguage
  readOnly?: boolean
  /** The editor's accessible name. */
  label: string
  /** CSS length; default 16rem. The frame grows to fit the code. */
  minHeight?: string
  onSave?: () => void
  /** Extra completions (an API the code may call), on top of the language's own. */
  completions?: CompletionSource
  invalid?: boolean
  className?: string
}) {
  // Read-only code ends at its last line, not on an empty numbered one.
  const shown = readOnly ? value.replace(/\n+$/, "") : value
  const lines = shown.split("\n").length
  // Reserve the final height before CodeMirror loads, so nothing jumps.
  const Editor = Impl[language]
  const reserve = `max(${minHeight ?? "16rem"}, ${lines * LINE_PX + PAD_PX}px)`
  return (
    <div
      style={{ minHeight: reserve }}
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-lg border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/20",
        readOnly && "bg-muted/30",
        invalid && "border-destructive ring-3 ring-destructive/20",
        className
      )}
    >
      <Editor
        value={shown}
        onChange={onChange}
        readOnly={readOnly}
        label={label}
        minHeight={minHeight}
        onSave={onSave}
        completions={completions}
      />
    </div>
  )
}
