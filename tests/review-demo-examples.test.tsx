/**
 * The navigation examples lead somewhere (review finding 11): every jump
 * lands on a section the example renders, with an id unique on the page,
 * and every entity chip opens a demo route that exists for that record.
 */
import { existsSync } from "node:fs"

import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/link", () => ({
  default: ({
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
    <a href={href} {...rest} />
  ),
}))

import { EntityChipExample } from "@/components/examples/entity-chip"
import { JumpNavExample } from "@/components/examples/jump-nav"
import { NODES, REGIONS } from "@/lib/demo-data"

describe("JumpNav example", () => {
  it("every jump has its own section", () => {
    const { container } = render(<JumpNavExample />)
    const hashes = [...container.querySelectorAll("a[href^='#']")].map((a) =>
      a.getAttribute("href")!.slice(1)
    )
    expect(hashes.length).toBe(3)
    for (const id of hashes) {
      expect(container.querySelectorAll(`[id="${id}"]`)).toHaveLength(1)
      // Namespaced, so it can't collide with the docs page's own sections.
      expect(id).toMatch(/^jump-example-/)
    }
  })
})

describe("EntityChip example", () => {
  it("every chip opens an existing demo record or page", () => {
    const { container } = render(<EntityChipExample />)
    const hrefs = [...container.querySelectorAll("a[href]")].map(
      (a) => new URL(a.getAttribute("href")!, "http://x")
    )
    expect(hrefs.length).toBe(4)
    for (const url of hrefs) {
      const node = url.pathname.match(/^\/demo\/nodes\/([^/]+)$/)
      if (node) {
        expect(NODES.map((n) => n.name)).toContain(decodeURIComponent(node[1]))
        continue
      }
      if (url.pathname === "/demo/nodes") {
        const region = url.searchParams.get("region")
        expect(REGIONS.map((r) => r.id)).toContain(region)
        continue
      }
      // A plain page: its route file exists.
      expect(
        existsSync(
          `app/demo/(panel)${url.pathname.replace(/^\/demo/, "")}/page.tsx`
        )
      ).toBe(true)
    }
  })
})
