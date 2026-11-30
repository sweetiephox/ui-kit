// @vitest-environment node
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, describe, expect, it, vi } from "vitest"

import { brandMark } from "@/lib/brand-mark"

// brandMark draws kitConfig.icon; here it is an icon made by bin/icon, the case a
// panel without a fitting lucide icon is in.
vi.mock("@/kit.config", async () => ({
  kitConfig: {
    icon: (await import("@/components/icons/topology-star-3-icon"))
      .TopologyStar3Icon,
  },
}))

const KIT = path.resolve(import.meta.dirname, "..")
const out = mkdtempSync(path.join(tmpdir(), "kit-icon-"))
afterAll(() => rmSync(out, { recursive: true, force: true }))

function add(ref: string) {
  const r = spawnSync(
    "python3",
    [path.join(KIT, "bin/icon"), "add", ref, out],
    {
      encoding: "utf8",
    }
  )
  expect(r.status, r.stderr).toBe(0)
  return readFileSync(path.join(out, `${ref.split("/")[1]}-icon.tsx`), "utf8")
}

// bin/icon is Python, run on a workstation; CI's Node image has no python3. The tab
// icon test below needs no Python and runs everywhere.
const python = spawnSync("python3", ["--version"]).status === 0

describe.skipIf(!python)("bin/icon add (needs python3)", () => {
  it("writes real elements, never an HTML string", () => {
    for (const ref of [
      "tabler/affiliate",
      "phosphor-fill/fish",
      "tabler-filled/star",
    ]) {
      const source = add(ref)
      expect(source).not.toContain("dangerouslySetInnerHTML")
      expect(source).toContain("createElement(tag")
      expect(source).toMatch(
        /\["(path|circle|rect|line|polyline|polygon|ellipse)", \{ /
      )
    }
  })

  it("keeps the kit's own generated icon current", () => {
    const committed = readFileSync(
      path.join(KIT, "components/icons/topology-star-3-icon.tsx"),
      "utf8"
    )
    const fresh = add("tabler/topology-star-3")
    const shapes = (s: string) => s.match(/\["[a-z]+", \{[^}]*\}\]/g)
    expect(shapes(committed)).toEqual(shapes(fresh))
  })
})

describe("the tab icon", () => {
  it("renders a bin/icon mark (ImageResponse has no DOM for an HTML string)", async () => {
    for (const size of [64, 180]) {
      const png = new Uint8Array(await brandMark(size).arrayBuffer())
      expect([...png.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    }
  })
})
