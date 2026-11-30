/**
 * The showcase can't drift from the kit:
 *
 * - every kit module has an example (or is the documented internal part of
 *   one that has);
 * - every example file is shown on a docs page through `<Example file=…>`;
 * - every docs nav link has a page, and every page is in the nav;
 * - the axe spec visits every docs and demo route;
 * - no vocabulary from the panels this kit was extracted from.
 *
 * A failure names what is missing. Fix the showcase, not the test.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { describe, expect, it } from "vitest"

import { DOCS_NAV } from "@/components/docs/nav"

function files(dir: string, match: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory()
      ? files(path, match)
      : match.test(name)
        ? [path]
        : []
  })
}

const read = (path: string) => readFileSync(path, "utf8")
const base = (path: string) =>
  path
    .split("/")
    .pop()!
    .replace(/\.tsx?$/, "")

const DOCS = "app/(docs)"
const docPages = files(DOCS, /^page\.tsx$/)
const examples = files("components/examples", /\.tsx$/)
const kit = files("components/kit", /\.tsx?$/)

/** A route from a page file: app/(docs)/components/tables/page.tsx → /components/tables. */
function routeOf(page: string, root: string, prefix = "") {
  const dir = relative(root, page).replace(/\/?page\.tsx$/, "")
  // Route groups, e.g. (panel), are not part of the URL.
  const parts = dir.split("/").filter((part) => part && !/^\(.*\)$/.test(part))
  return `${prefix}/${parts.join("/")}`.replace(/\/$/, "") || "/"
}

/**
 * Kit modules no example imports directly, each with the kit module or
 * example that renders it (and must import it).
 */
const INTERNAL: Record<string, string> = {
  "code-editor-impl": "components/kit/code-editor-python.tsx",
  "code-editor-python": "components/kit/code-editor.tsx",
  "code-editor-json": "components/kit/code-editor.tsx",
  "command-palette-body": "components/kit/command-palette.tsx",
  "date-field-calendar": "components/kit/date-field.tsx",
  "date-field-days": "components/kit/date-field.tsx",
  "shell-nav": "components/kit/app-shell.tsx",
  "theme-toggle": "components/kit/app-shell.tsx",
  "theme-color": "app/layout.tsx",
  "command-palette": "components/kit/app-shell.tsx",
  "nav-trail": "components/kit/page-header.tsx",
  "columns-menu": "components/kit/list-table.tsx",
  "row-select": "components/kit/list-table.tsx",
  "bulk-bar": "components/kit/list-table.tsx",
  "row-link": "components/kit/list-table.tsx",
  "sort-head": "components/kit/list-table.tsx",
  "sidebar-auto-collapse": "components/kit/app-shell.tsx",
}

describe("showcase coverage", () => {
  it("every kit module has an example", () => {
    const sources = examples.map(read)
    const missing = kit.map(base).filter((name) => {
      const imported = sources.some((src) =>
        src.includes(`@/components/kit/${name}"`)
      )
      if (imported) return false
      const host = INTERNAL[name]
      return !(
        host &&
        (read(host).includes(`/kit/${name}"`) ||
          read(host).includes(`./${name}"`))
      )
    })
    expect(missing).toEqual([])
  })

  it("every example file is shown on a docs page", () => {
    const shown = new Set(
      docPages.flatMap((page) =>
        [...read(page).matchAll(/file="(components\/examples\/[^"]+)"/g)].map(
          (m) => m[1]
        )
      )
    )
    const missing = examples.filter((file) => !shown.has(file))
    expect(missing).toEqual([])
  })

  it("every <Example file> and <Source file> exists", () => {
    const broken = docPages.flatMap((page) =>
      [...read(page).matchAll(/\bfile="([^"]+)"/g)]
        .map((m) => m[1])
        .filter((file) => !existsSync(file))
        .map((file) => `${page}: ${file}`)
    )
    expect(broken).toEqual([])
  })

  it("every nav href has a page, and every page is in the nav", () => {
    const hrefs = DOCS_NAV.flatMap((group) =>
      group.items.map((item) => item.href)
    )
    const routes = new Set(docPages.map((page) => routeOf(page, DOCS)))
    expect(hrefs.filter((href) => !routes.has(href))).toEqual([])
    expect([...routes].filter((route) => !hrefs.includes(route))).toEqual([])
  })

  it("the axe spec visits every docs and demo route", () => {
    const spec = read("e2e/a11y.spec.ts")
    const listed = new Set(
      [...spec.matchAll(/^\s*"(\/[^"]*)",?$/gm)].map((m) => m[1])
    )
    const demoPages = files("app/demo", /^page\.tsx$/).map((page) =>
      routeOf(page, "app/demo", "/demo")
    )
    const wanted = [
      ...docPages.map((page) => routeOf(page, DOCS)),
      ...demoPages,
    ]
    // Dynamic segments: the spec lists the route with a real value instead.
    const missing = wanted.filter((route) =>
      route.includes("[")
        ? ![...listed].some((path) =>
            new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`).test(path)
          )
        : !listed.has(route)
    )
    expect(missing).toEqual([])
  })

  it("no machine paths", () => {
    // Built from parts, so this file doesn't match itself: a home directory
    // (macOS or Linux) never belongs in a tracked file.
    const words = new RegExp(["/Us" + "ers/", "/ho" + "me/[a-z]"].join("|"))
    const offenders = [
      ...["app", "components", "lib", "hooks", "tests", "e2e", "bin"]
        .concat(["docs", "templates"])
        .flatMap((dir) =>
          files(dir, /\.(tsx?|css|mjs|md|ya?ml|json)$|^[^.]+$/)
        ),
      ...["DESIGN.md", "AGENTS.md", "CLAUDE.md", "GEMINI.md", "README.md"],
      ...["CHANGELOG.md", "kit.manifest.json"],
    ].flatMap((path) =>
      read(path)
        .split("\n")
        .map((line, index) => ({ line, at: `${path}:${index + 1}` }))
        .filter(({ line }) => words.test(line))
        .map(({ at }) => at)
    )
    expect(offenders).toEqual([])
  })
})

describe("DESIGN.md references", () => {
  // "Components › Tables, Voice and copy": each part is a path of headings.
  const headings = new Set(
    read("DESIGN.md")
      .split("\n")
      .filter((line) => /^#{2,3} /.test(line))
      .map((line) => line.replace(/^#+ (\d+\. )?/, "").trim())
  )

  it("every DesignRef on a docs page names headings that exist", () => {
    const missing = docPages.flatMap((page) =>
      [...read(page).matchAll(/<DesignRef section="([^"]+)"/g)]
        .flatMap((m) => m[1].split(", "))
        .flatMap((part) => part.split(" › "))
        .filter((heading) => !headings.has(heading))
        .map((heading) => `${page}: ${heading}`)
    )
    expect(missing).toEqual([])
  })
})

describe("shell scrolling", () => {
  it("only #main scrolls: the shell clips instead of hiding overflow", () => {
    // overflow-hidden boxes are scroll containers; a #hash jump scrolled them
    // and pushed the top bar off screen.
    const shell = read("components/kit/app-shell.tsx")
    expect(shell).toMatch(
      /SidebarProvider[\s\S]*?className="h-dvh overflow-clip"/
    )
    expect(shell).toContain(
      '<SidebarInset className="h-dvh min-w-0 overflow-clip">'
    )
    // The docs' example frame clips too, so a BulkBar inside it sticks.
    expect(read("components/docs/doc.tsx")).toContain(
      'className="overflow-clip surface"'
    )
  })
})
