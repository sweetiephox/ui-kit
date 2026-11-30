import path from "node:path"
import {
  CheckIcon,
  ChevronRightIcon,
  CodeIcon,
  LinkIcon,
  XIcon,
} from "lucide-react"

import { Source } from "@/components/docs/code"
import { LinkButton } from "@/components/kit/link-button"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"

export function DocPage({
  title,
  lead,
  children,
}: {
  title: string
  lead: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <article className="mx-auto grid w-full max-w-4xl animate-page-in grid-cols-[minmax(0,1fr)] gap-12 px-4 pt-8 pb-24 sm:px-8">
      <header className="grid gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        <div className="max-w-[68ch] text-base text-pretty text-muted-foreground">
          {lead}
        </div>
      </header>
      {children}
    </article>
  )
}

/** A section with an anchor, so a teammate can link straight to it. */
export function DocSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      className="grid scroll-mt-4 grid-cols-[minmax(0,1fr)] gap-5"
    >
      <div className="grid gap-0.5">
        {/* The anchor is an icon button beside the title, never the title
            itself (no clickable text). */}
        <div className="group/anchor flex items-center gap-1">
          <h2 className="text-base leading-8 font-semibold text-balance">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon-xs"
            nativeButton={false}
            aria-label={`Link to ${title}`}
            className="text-muted-foreground opacity-0 group-focus-within/anchor:opacity-100 group-hover/anchor:opacity-100"
            render={<a href={`#${id}`} />}
          >
            <LinkIcon aria-hidden />
          </Button>
        </div>
        {description ? (
          <div className="max-w-[68ch] text-sm text-pretty text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
            {description}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  )
}

/**
 * A live example and the file it comes from. The preview is the real
 * component; "Code" shows the example file verbatim.
 */
export function Example({
  file,
  children,
  className,
  bleed = false,
}: {
  /** The example’s own file, from the project root. */
  file?: string
  children: React.ReactNode
  className?: string
  /** Preview without padding, for full-width tables and shells. */
  bleed?: boolean
}) {
  return (
    // overflow-clip, not -hidden: it clips to the rounded frame without
    // becoming a scroll container, so sticky children (a BulkBar, a FormBar)
    // stick to the page's scroller, as they do on a real page.
    <div data-slot="example" className="overflow-clip surface">
      <div
        className={cn("bg-background", bleed ? "p-0" : "p-4 sm:p-6", className)}
      >
        {children}
      </div>
      {file ? (
        <details className="group/details border-t bg-muted/50">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 text-xs text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              className="size-3.5 transition-transform group-open/details:rotate-90"
              aria-hidden
            />
            <CodeIcon className="size-3.5" aria-hidden />
            <span className="font-mono" translate="no">
              {file}
            </span>
          </summary>
          <div className="border-t p-2">
            {/* The summary already names the file; the header shows its type. */}
            <Source file={file} caption={path.extname(file).slice(1)} />
          </div>
        </details>
      ) : null}
    </div>
  )
}

/**
 * The one label → value row of the docs' lists (Rules, Keys, the motion
 * list): label 2fr, value 3fr from `sm`, stacked on phones, inside a
 * `surface-divided`. Punctuation: a Rules rule is a sentence and ends with a
 * period; a label that names something (a key, a state, a motion) has none.
 */
export const DOC_ROW =
  "grid gap-1 bg-card px-4 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6"

/** Do / don’t pairs: the rule and the reason, side by side. */
export function Rules({
  items,
}: {
  items: { rule: React.ReactNode; why: React.ReactNode }[]
}) {
  return (
    <dl className="surface-divided">
      {items.map((item, index) => (
        <div key={index} className={DOC_ROW}>
          <dt className="text-sm font-medium [&_code]:font-mono [&_code]:text-[0.8rem]">
            {item.rule}
          </dt>
          <dd className="text-sm text-muted-foreground [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
            {item.why}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * When to reach for a component and when not to. Every "not" names the
 * alternative, with a link to where it is documented.
 */
export function UseWhen({
  use,
  avoid,
}: {
  use: React.ReactNode[]
  avoid: { when: React.ReactNode; instead: string; href: string }[]
}) {
  return (
    <div className="grid gap-px overflow-clip rounded-xl bg-foreground/10 ring-1 ring-foreground/10 sm:grid-cols-2">
      <div className="grid content-start gap-2 bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <CheckIcon className="size-4 text-ok-fg" aria-hidden />
          Use it for
        </h3>
        <ul className="grid list-disc gap-1.5 pl-5 text-sm text-muted-foreground [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
          {use.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </div>
      <div className="grid content-start gap-2 bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <XIcon className="size-4 text-danger-fg" aria-hidden />
          Not for
        </h3>
        <ul className="grid gap-2.5 text-sm text-muted-foreground [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
          {avoid.map((item, index) => (
            <li key={index} className="grid justify-items-start gap-1">
              <span>{item.when}</span>
              <LinkButton
                href={item.href}
                variant="ghost"
                size="xs"
                className="-ml-2"
              >
                Use {item.instead}
                <ChevronRightIcon data-icon="inline-end" aria-hidden />
              </LinkButton>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Keys and what they do, for a component's keyboard section. */
export function Keys({
  items,
}: {
  items: [keys: string, what: React.ReactNode][]
}) {
  return (
    <dl className="surface-divided">
      {items.map(([keys, what]) => (
        <div key={keys} className={cn(DOC_ROW, "items-start")}>
          <dt className="flex flex-wrap items-center gap-1">
            {keys.split(" / ").map((combo, index) => (
              <span key={combo} className="flex items-center gap-1">
                {index ? (
                  <span className="text-xs text-muted-foreground">or</span>
                ) : null}
                <KbdGroup>
                  {combo.split("+").map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </KbdGroup>
              </span>
            ))}
          </dt>
          <dd className="text-sm text-muted-foreground [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
            {what}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Named states of a component, each with what the reader sees. */
export function StateList({
  items,
}: {
  items: { state: string; what: React.ReactNode }[]
}) {
  return (
    <dl className="surface-divided sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.state} className="grid content-start gap-1 bg-card p-4">
          <dt className="text-sm font-medium">{item.state}</dt>
          <dd className="text-sm text-muted-foreground [&_code]:font-mono [&_code]:text-[0.8rem] [&_code]:text-foreground">
            {item.what}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Where a rule set lives in DESIGN.md, under a Rules list. */
export function DesignRef({ section }: { section: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      The source of these rules is{" "}
      <span className="font-mono text-foreground/80">
        DESIGN.md › {section}
      </span>
      . When this page and that file disagree, fix one of them.
    </p>
  )
}

export function NextLink({ href, label }: { href: string; label: string }) {
  return (
    <LinkButton href={href} className="w-fit">
      {label}
      <ChevronRightIcon data-icon="inline-end" aria-hidden />
    </LinkButton>
  )
}
