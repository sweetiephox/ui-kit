// @vitest-environment node
/**
 * bin/new-panel --example: the opt-in starter files come from the
 * manifest's `examples`, at the commit the panel's lock names, are written
 * as the panel's own files (never in the lock), and never overwrite one.
 */
import { execFileSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { KitError, LOCK, install, installExample } from "../bin/kit-lib.mjs"

function git(cwd: string, ...args: string[]) {
  return execFileSync(
    "git",
    [
      "-c",
      "user.name=kit-test",
      "-c",
      "user.email=kit-test@example.invalid",
      ...args,
    ],
    { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  ).trim()
}
function put(dir: string, path: string, text: string) {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), text)
}

let root: string
let kit: string
let panel: string

function makeKit(examples: unknown) {
  kit = join(root, "kit")
  mkdirSync(kit)
  git(kit, "init", "-q", "-b", "main")
  put(kit, "lib/a.ts", "export const a = 1\n")
  put(kit, "templates/examples/list/app/(panel)/items/page.tsx", "page v1\n")
  put(kit, "templates/examples/list/lib/items-api.ts", "api v1\n")
  put(
    kit,
    "kit.manifest.json",
    JSON.stringify({
      kit: "test/kit",
      packages: {},
      files: { "lib/a.ts": { class: "kit" } },
      examples,
    })
  )
  put(kit, "KIT_VERSION", "1.0.0\n")
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", "v1")
}

const LIST = {
  list: {
    "app/(panel)/items/page.tsx": {
      from: "templates/examples/list/app/(panel)/items/page.tsx",
    },
    "lib/items-api.ts": { from: "templates/examples/list/lib/items-api.ts" },
  },
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "kit-example-"))
  panel = join(root, "panel")
  mkdirSync(panel)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("installExample", () => {
  it("copies the example from the lock's commit, outside the lock", () => {
    makeKit(LIST)
    install({ kitDir: kit, panelDir: panel })
    const lock = readFileSync(join(panel, LOCK), "utf8")
    // A later kit commit changes the example; the panel gets its own commit's.
    put(kit, "templates/examples/list/lib/items-api.ts", "api v2\n")
    git(kit, "commit", "-qam", "v2")

    const { paths } = installExample({
      kitDir: kit,
      panelDir: panel,
      name: "list",
    })
    expect(paths).toEqual(["app/(panel)/items/page.tsx", "lib/items-api.ts"])
    expect(readFileSync(join(panel, "lib/items-api.ts"), "utf8")).toBe(
      "api v1\n"
    )
    expect(readFileSync(join(panel, LOCK), "utf8")).toBe(lock)
  })

  it("refuses, writing nothing, when a file exists", () => {
    makeKit(LIST)
    put(panel, "lib/items-api.ts", "mine\n")
    expect(() =>
      installExample({ kitDir: kit, panelDir: panel, name: "list" })
    ).toThrow(/already has lib\/items-api.ts/)
    expect(existsSync(join(panel, "app/(panel)/items/page.tsx"))).toBe(false)
    expect(readFileSync(join(panel, "lib/items-api.ts"), "utf8")).toBe("mine\n")
  })

  it("names the examples the kit has when asked for another", () => {
    makeKit(LIST)
    expect(() =>
      installExample({ kitDir: kit, panelDir: panel, name: "grid" })
    ).toThrow(/no example "grid"; it has: list/)
  })

  it("refuses a manifest whose example path leaves the panel", () => {
    makeKit({ list: { "../evil.ts": { from: "lib/a.ts" } } })
    expect(() =>
      installExample({ kitDir: kit, panelDir: panel, name: "list" })
    ).toThrow(KitError)
    expect(existsSync(join(root, "evil.ts"))).toBe(false)
  })
})
