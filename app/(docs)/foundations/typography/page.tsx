import type { Metadata } from "next"

import { DOC_ROW, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Typography" }

const SCALE = [
  {
    role: "Page title",
    className: "text-2xl font-semibold tracking-tight",
    spec: "text-2xl · 600 · tight",
    sample: "Nodes",
  },
  {
    role: "Identifier title",
    className: "font-mono text-xl font-semibold",
    spec: "font-mono text-xl · 600",
    sample: "ams-edge-01",
  },
  {
    role: "Section",
    className: "text-base font-semibold",
    spec: "text-base · 600",
    sample: "Probes",
  },
  {
    role: "Card title",
    className: "text-base font-medium",
    spec: "text-base · 500 (CardTitle)",
    sample: "Concurrency",
  },
  {
    role: "Stat value",
    className: "text-2xl font-semibold tracking-tight tabular-nums",
    spec: "text-2xl · 600 · tabular-nums",
    sample: "1,284,903",
  },
  {
    role: "Body / table",
    className: "text-sm",
    spec: "text-sm · 400",
    sample: "Last run finished 4m ago with 12,840 items.",
  },
  {
    role: "Meta / label",
    className: "text-xs text-muted-foreground",
    spec: "text-xs · muted",
    sample: "updated 12s ago",
  },
  {
    role: "Code / output",
    className: "font-mono text-xs",
    spec: "font-mono text-xs",
    sample: "TimeoutError: page.goto: 30000ms exceeded",
  },
]

export default function TypographyPage() {
  return (
    <DocPage
      title="Typography"
      lead={
        <p>
          Inter for everything people read, with Cyrillic loaded. Geist Mono for
          what machines read: identifiers, tokens, error output. The interface
          is dense, so the base size is{" "}
          <code className="font-mono text-sm">text-sm</code>.
        </p>
      }
    >
      <DocSection
        id="scale"
        title="Scale"
        description="Eight roles. If a screen seems to need a ninth, it needs fewer words instead."
      >
        <ul className="surface-divided">
          {SCALE.map((item) => (
            <li
              key={item.role}
              className={cn(DOC_ROW, "sm:items-baseline")}
            >
              <div className="grid gap-0.5">
                <span className="text-sm font-medium">{item.role}</span>
                <code className="font-mono text-[0.7rem] text-muted-foreground">
                  {item.spec}
                </code>
              </div>
              <span className={`${item.className} min-w-0 break-words`}>
                {item.sample}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="numbers"
        title="Numbers"
        description="Tables and badges use tabular figures automatically (globals.css). Add tabular-nums anywhere else a number can change while you watch it."
      >
        <div className="grid gap-4 surface p-4 sm:grid-cols-2">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Proportional</span>
            <span className="text-lg">1,111 items</span>
            <span className="text-lg">8,808 items</span>
          </div>
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">tabular-nums</span>
            <span className="text-lg tabular-nums">1,111 items</span>
            <span className="text-lg tabular-nums">8,808 items</span>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="cyrillic"
        title="Cyrillic"
        description="Store, category and brand names come back in Russian. Inter covers them, so there are no fallback-font jumps in a table."
      >
        <p className="surface p-4 text-sm">
          Детский мир · Категория «Игрушки» · 4 310 товаров ·{" "}
          <span className="font-mono">detmir.ru_category</span>
        </p>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Sentence case everywhere.",
              why: "Buttons, titles, menu items and table headers. No ALL-CAPS labels and no Title Case.",
            },
            {
              rule: "Mono only for strings someone might copy or grep.",
              why: "Node names, IDs, addresses, tokens and output, nothing else. Mono on prose or labels makes them read as values.",
            },
            {
              rule: "Say “never”, “—” or “no median yet”, not 0.",
              why: "Unknown and zero are different facts. Every formatter in lib/format.ts keeps them apart.",
            },
            {
              rule: "Buttons name the action and keep the name.",
              why: "“Delete pool” opens a dialog whose button says “Delete pool”, and the toast says “Pool deleted”.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
