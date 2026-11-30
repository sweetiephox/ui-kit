// @vitest-environment node
/**
 * bin/icon add never silently replaces a different icon at the same file
 * (tabler/star then tabler-filled/star): it refuses and suggests an alias;
 * --as writes the second variant beside the first, --force replaces on purpose.
 */
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const KIT = path.resolve(import.meta.dirname, "..")
const python = spawnSync("python3", ["--version"]).status === 0

let out: string
beforeEach(() => {
  out = mkdtempSync(path.join(tmpdir(), "review-tools-icon-"))
})
afterEach(() => rmSync(out, { recursive: true, force: true }))

const icon = (...args: string[]) => {
  const r = spawnSync("python3", [path.join(KIT, "bin/icon"), "add", ...args], {
    encoding: "utf8",
  })
  return { code: r.status, out: r.stdout, err: r.stderr }
}
const read = (name: string) => readFileSync(path.join(out, name), "utf8")

describe.skipIf(!python)("bin/icon add: variants (needs python3)", () => {
  it("refuses to replace another variant, and says how to add it", () => {
    expect(icon("tabler/star", out).code).toBe(0)
    const outline = read("star-icon.tsx")
    const filled = icon("tabler-filled/star", out)
    expect(filled.code).toBe(1)
    expect(filled.err).toMatch(/holds tabler\/star, not tabler-filled\/star/)
    expect(filled.err).toMatch(/--as star-filled/)
    expect(read("star-icon.tsx")).toBe(outline)
  })

  it("--as writes the second variant beside the first", () => {
    icon("tabler/star", out)
    const r = icon("tabler-filled/star", out, "--as", "star-filled")
    expect(r.code).toBe(0)
    expect(r.out).toContain(
      `import { StarFilledIcon } from "@/${out.replace(/^\/+/, "")}/star-filled-icon"`
    )
    expect(readdirSync(out).sort()).toEqual([
      "star-filled-icon.tsx",
      "star-icon.tsx",
    ])
    expect(read("star-filled-icon.tsx")).toMatch(/tabler-filled\/star/)
    expect(read("star-filled-icon.tsx")).toMatch(
      /export function StarFilledIcon/
    )
    expect(read("star-icon.tsx")).toMatch(/export function StarIcon/)
  })

  it("an identical regeneration is a no-op; --force replaces on purpose", () => {
    icon("tabler/star", out)
    const again = icon("tabler/star", out)
    expect(again.code).toBe(0)
    expect(again.out).toMatch(/already tabler\/star; unchanged/)
    const forced = icon("tabler-filled/star", out, "--force")
    expect(forced.code).toBe(0)
    expect(read("star-icon.tsx")).toMatch(/tabler-filled\/star/)
  })

  it("refuses an invalid alias", () => {
    const r = icon("tabler/star", out, "--as", "Bad/Name")
    expect(r.code).toBe(1)
    expect(r.err).toMatch(/bad --as/)
  })
})
