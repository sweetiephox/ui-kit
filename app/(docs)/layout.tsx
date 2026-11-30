import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import Link from "next/link"
import { ExternalLinkIcon } from "lucide-react"

import { DOCS_NAV } from "@/components/docs/nav"
import { AppShell } from "@/components/kit/app-shell"
import { Kbd } from "@/components/ui/kbd"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { kitConfig } from "@/kit.config"
import type { PaletteEntry } from "@/lib/commands"

import "./docs.css"

/** The showcase runs in the same shell it documents. */
export default async function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const index = await docsIndex()
  return (
    <AppShell
      product={kitConfig.productName}
      icon={kitConfig.icon}
      nav={DOCS_NAV}
      collapsible="offcanvas"
      // No icons, so no rail: on tablets the nav folds away entirely and the
      // top bar's toggle brings it back, so examples get the page's width.
      autoCollapse
      contained={false}
      commandPalette
      // ⌘K finds every section and the kit names it covers ("ListTable",
      // "usePoll", "filter bar"), and only the examples' own commands, not
      // the demo commands of the live demo lists embedded in the pages.
      paletteIndex={index}
      paletteCommandGroups={["Example"]}
      actions={
        <span className="mr-1 hidden text-xs text-muted-foreground sm:inline">
          <Kbd>D</Kbd> toggles dark mode
        </span>
      }
      footer={
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/demo" target="_blank" />}
              className="text-muted-foreground"
            >
              <ExternalLinkIcon aria-hidden />
              Open the live demo panel
              <span className="sr-only"> (opens in a new tab)</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      }
    >
      {children}
    </AppShell>
  )
}

/*
 * The docs' ⌘K index, read from this repo's sources at build time: every
 * <DocSection id title> of every page in DOCS_NAV, with the names of the
 * kit's exports (components, hooks, helpers) the section mentions as its
 * keywords.
 */
let cached: Promise<PaletteEntry[]> | null = null
function docsIndex() {
  cached ??= buildDocsIndex().catch(() => [])
  return cached
}

const root = () => /*turbopackIgnore: true*/ process.cwd()

async function kitNames(): Promise<Set<string>> {
  const names = new Set<string>()
  for (const dir of ["components/kit", "hooks", "lib"]) {
    const files = await readdir(path.join(/*turbopackIgnore: true*/ root(), dir))
    for (const file of files) {
      if (!/\.tsx?$/.test(file) || file.startsWith("demo-")) continue
      const code = await readFile(path.join(/*turbopackIgnore: true*/ root(), dir, file), "utf8")
      for (const match of code.matchAll(
        /export (?:async )?(?:function|const|class) ([A-Za-z]\w{3,})/g
      ))
        names.add(match[1])
    }
  }
  return names
}

async function buildDocsIndex(): Promise<PaletteEntry[]> {
  const names = await kitNames()
  const entries: PaletteEntry[] = []
  for (const group of DOCS_NAV) {
    for (const item of group.items) {
      const file = path.join(
        /*turbopackIgnore: true*/ root(),
        "app/(docs)",
        item.href === "/" ? "" : item.href,
        "page.tsx"
      )
      let code: string
      try {
        code = await readFile(file, "utf8")
      } catch {
        continue
      }
      const blocks = code.split("<DocSection").slice(1)
      for (const block of blocks) {
        const head = block.slice(0, 600)
        const id = /\bid="([^"]+)"/.exec(head)?.[1]
        const title = /\btitle=(?:"([^"]+)"|\{"([^"]+)"\})/.exec(head)
        const label = title?.[1] ?? title?.[2]
        if (!id || !label) continue
        const body = block.split("</DocSection>")[0]
        const mentioned = new Set<string>()
        for (const word of body.matchAll(/\b[A-Za-z]\w{3,}\b/g))
          if (names.has(word[0])) mentioned.add(word[0])
        entries.push({
          href: `${item.href}#${id}`,
          label,
          group: item.label,
          keywords: [...mentioned],
        })
      }
    }
  }
  return entries
}
