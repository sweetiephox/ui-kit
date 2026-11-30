import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"
import { codeToHtml } from "shiki"

import { CodeScroll } from "@/components/docs/code-scroll"
import { CopyButton } from "@/components/kit/copy-button"
import { cn } from "@/lib/utils"

/**
 * Pages render per request (the nonce CSP), so highlighting and file reads
 * are cached for the server's life in production: shiki runs once per block,
 * not on every visit. Dev skips the cache, so edited sources show at once.
 */
const PROD = process.env.NODE_ENV === "production"
const cached = <T,>(
  store: Map<string, Promise<T>>,
  key: string,
  make: () => Promise<T>
) => {
  if (!PROD) return make()
  let hit = store.get(key)
  if (!hit) {
    hit = make()
    store.set(key, hit)
    // A failure is not kept: the next request tries again.
    hit.catch(() => store.delete(key))
  }
  return hit
}
const highlighted = new Map<string, Promise<string>>()
const sources = new Map<string, Promise<string>>()

/**
 * Highlights on the server; both themes ship, CSS picks one.
 * The copy button sits in its own header strip, so code never runs under it;
 * the body is capped at 24 lines and fades the edge where more is hidden.
 */
export async function Code({
  code,
  lang = "tsx",
  caption,
  className,
}: {
  code: string
  lang?: string
  /** The header's text (a file name); defaults to the language. */
  caption?: string
  className?: string
}) {
  const html = await cached(highlighted, `${lang}\0${code}`, () =>
    codeToHtml(code.trimEnd(), {
      lang,
      // The high-contrast themes: github-light's orange and red, and
      // github-dark's grey comments (3.7:1 on the dark card), fail 4.5:1.
      themes: {
        light: "github-light-high-contrast",
        dark: "github-dark-high-contrast",
      },
      defaultColor: false,
    })
  )
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-clip rounded-lg border bg-card has-[.code-block:focus-visible]:ring-3 has-[.code-block:focus-visible]:ring-ring/50",
        className
      )}
    >
      <div className="flex h-9 items-center justify-between gap-2 border-b bg-muted/50 pr-1.5 pl-4">
        <span
          className="truncate font-mono text-xs text-muted-foreground"
          translate="no"
        >
          {caption ?? lang}
        </span>
        <CopyButton value={code} label="code" size="icon-xs" />
      </div>
      <CodeScroll label={`${caption ?? lang} code`} html={html} />
    </div>
  )
}

/** Shows a file from this repository, so the docs can’t drift from the code. */
export async function Source({
  file,
  lang,
  caption,
  className,
}: {
  /** Path from the project root, e.g. "components/kit/stat.tsx". */
  file: string
  lang?: string
  /** The header's text; defaults to the file's path. */
  caption?: string
  className?: string
}) {
  const code = await cached(sources, file, () =>
    readFile(
      // Reads this repo’s own sources (traced into the build); not a runtime asset.
      path.join(/*turbopackIgnore: true*/ process.cwd(), file),
      "utf8"
    )
  )
  return (
    <Code
      code={code}
      lang={lang ?? path.extname(file).slice(1)}
      caption={caption ?? file}
      className={className}
    />
  )
}
