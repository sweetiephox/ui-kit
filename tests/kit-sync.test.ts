// @vitest-environment node
/**
 * The update model (docs/kit-sync.md) against real git: each test builds a
 * small kit repo and a panel in a temp dir, then runs bin/kit-lib.mjs and the
 * two CLIs over them.
 */
import { execFileSync, spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  KitError,
  LOCK,
  changelogBetween,
  compareVersions,
  diff,
  install,
  sha256,
  statusOf,
  sync,
} from "../bin/kit-lib.mjs"

const BIN = join(process.cwd(), "bin")

/** git with a throwaway identity (commits outside the usual trees are refused otherwise). */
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
const get = (dir: string, path: string) => readFileSync(join(dir, path), "utf8")

/** Ten numbered lines, so two edits far apart merge cleanly. */
const lines = (tag: string, edits: Record<number, string> = {}) =>
  Array.from(
    { length: 10 },
    (_, i) => edits[i + 1] ?? `${tag} line ${i + 1}`
  ).join("\n") + "\n"

const CHANGELOG = (entries: [string, string][]) =>
  "# Changelog\n\n" +
  entries.map(([v, body]) => `## ${v} — 2026-11-21\n\n- ${body}\n`).join("\n")

let root: string
let kit: string
let panel: string

/** Kit v1.0.0: five kit files, a template scaffold, a plain scaffold. */
function makeKit() {
  kit = join(root, "kit")
  mkdirSync(kit)
  git(kit, "init", "-q", "-b", "main")
  const files: Record<string, unknown> = {}
  for (const f of ["a", "b", "c", "d", "e"]) {
    put(kit, `lib/${f}.ts`, lines(f))
    files[`lib/${f}.ts`] = { class: "kit" }
  }
  put(
    kit,
    "templates/config.ts",
    'export const name = "<name>" // kit <KIT_VERSION>\n'
  )
  put(kit, "templates/notes.md", "scaffold notes\n")
  files["config.ts"] = {
    class: "scaffold",
    from: "templates/config.ts",
    template: true,
  }
  files["notes.md"] = { class: "scaffold", from: "templates/notes.md" }
  put(
    kit,
    "kit.manifest.json",
    JSON.stringify(
      {
        kit: "test/kit",
        packages: { dependencies: { leftpad: "1.0.0" } },
        remove: ["junk.txt"],
        files,
      },
      null,
      2
    )
  )
  put(kit, "KIT_VERSION", "1.0.0\n")
  put(kit, "CHANGELOG.md", CHANGELOG([["1.0.0", "first"]]))
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", "v1.0.0")
  git(kit, "tag", "v1.0.0")
}

/** A kit commit: write files (null deletes), bump the version, tag it. */
function release(
  version: string,
  changes: Record<string, string | null>,
  manifest?: (m: { files: Record<string, unknown> }) => void
) {
  for (const [path, text] of Object.entries(changes)) {
    if (text === null) unlinkSync(join(kit, path))
    else put(kit, path, text)
  }
  if (manifest) {
    const m = JSON.parse(get(kit, "kit.manifest.json"))
    manifest(m)
    put(kit, "kit.manifest.json", JSON.stringify(m, null, 2))
  }
  const log = get(kit, "CHANGELOG.md").replace(
    "# Changelog\n\n",
    `# Changelog\n\n## ${version} — 2026-11-21\n\n- release ${version}\n\n`
  )
  put(kit, "CHANGELOG.md", log)
  put(kit, "KIT_VERSION", `${version}\n`)
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", `v${version}`)
  git(kit, "tag", `v${version}`)
}

/** A panel installed from the kit's HEAD, committed in its own repo. */
function makePanel() {
  panel = join(root, "panel")
  mkdirSync(panel)
  git(panel, "init", "-q", "-b", "main")
  put(panel, "junk.txt", "from the scaffolder\n")
  put(
    panel,
    "package.json",
    JSON.stringify({ dependencies: { leftpad: "0.9.0" } })
  )
  install({
    kitDir: kit,
    panelDir: panel,
    vars: { name: "demo", PORT: "3100" },
  })
  commitPanel("install")
}

function commitPanel(message: string) {
  git(panel, "add", "-A")
  git(panel, "commit", "-q", "--allow-empty", "-m", message)
}

const lock = () => JSON.parse(get(panel, LOCK))
const statuses = (d: ReturnType<typeof diff>) =>
  Object.fromEntries(
    d.files.map((f: { path: string; status: string }) => [f.path, f.status])
  )

function cli(script: string, ...args: string[]) {
  const r = spawnSync(
    "node",
    [join(BIN, script), panel, "--kit", kit, ...args],
    {
      encoding: "utf8",
    }
  )
  return { code: r.status, out: r.stdout, err: r.stderr }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "kit-sync-test-"))
  makeKit()
  makePanel()
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("statusOf", () => {
  it("names each combination of lock, panel and kit hashes", () => {
    expect(statusOf({ lock: "L", panel: "L", kit: "L" })).toBe("unchanged")
    expect(statusOf({ lock: "L", panel: "L", kit: "K" })).toBe(
      "upstream-changed"
    )
    expect(statusOf({ lock: "L", panel: "P", kit: "L" })).toBe("local-edit")
    expect(statusOf({ lock: "L", panel: "P", kit: "K" })).toBe("conflict")
    expect(statusOf({ lock: "L", panel: "K", kit: "K" })).toBe("unchanged")
    expect(statusOf({ lock: "L", panel: null, kit: "L" })).toBe("missing")
    expect(statusOf({ lock: null, panel: null, kit: "K" })).toBe("new-in-kit")
    expect(statusOf({ lock: "L", panel: "L", kit: null })).toBe(
      "removed-in-kit"
    )
  })
})

describe("install (bin/new-panel)", () => {
  it("copies kit files, renders scaffold templates, removes, and locks", () => {
    expect(get(panel, "lib/a.ts")).toBe(lines("a"))
    expect(get(panel, "config.ts")).toBe(
      'export const name = "demo" // kit 1.0.0\n'
    )
    expect(existsSync(join(panel, "junk.txt"))).toBe(false)
    const l = lock()
    expect(l).toMatchObject({
      kit: "test/kit",
      version: "1.0.0",
      commit: git(kit, "rev-parse", "HEAD"),
    })
    expect(l.files["lib/a.ts"]).toEqual({
      class: "kit",
      sha256: sha256(Buffer.from(lines("a"))),
    })
    expect(l.files["config.ts"]).toMatchObject({
      class: "scaffold",
      from: "templates/config.ts",
    })
  })

  it("refuses a panel that already has a lock", () => {
    expect(() => install({ kitDir: kit, panelDir: panel, vars: {} })).toThrow(
      KitError
    )
  })
})

describe("kit-diff", () => {
  it("reports every status", () => {
    release(
      "1.1.0",
      {
        "lib/b.ts": lines("b", { 2: "kit edit" }), // upstream-changed
        "lib/e.ts": lines("e", { 3: "kit edit" }), // conflict (panel edits it too)
        "lib/f.ts": lines("f"), // new-in-kit
        "lib/a.ts": null, // removed-in-kit
      },
      (m) => {
        m.files["lib/f.ts"] = { class: "kit" }
        delete m.files["lib/a.ts"]
      }
    )
    put(panel, "lib/d.ts", lines("d", { 1: "panel edit" })) // local-edit
    put(panel, "lib/e.ts", lines("e", { 9: "panel edit" }))
    unlinkSync(join(panel, "lib/c.ts")) // missing

    const d = diff({ kitDir: kit, panelDir: panel })
    expect(statuses(d)).toEqual({
      "lib/a.ts": "removed-in-kit",
      "lib/b.ts": "upstream-changed",
      "lib/c.ts": "missing",
      "lib/d.ts": "local-edit",
      "lib/e.ts": "conflict",
      "lib/f.ts": "new-in-kit",
    })
    expect(d.drift).toBe(true)
    expect(d.from.version).toBe("1.0.0")
    expect(d.to.version).toBe("1.1.0")
  })

  it("exits 0 when clean, 1 on drift, and prints JSON with --json", () => {
    expect(cli("kit-diff.mjs").code).toBe(0)
    put(panel, "lib/d.ts", lines("d", { 1: "panel edit" }))
    const r = cli("kit-diff.mjs")
    expect(r.code).toBe(1)
    expect(r.out).toContain("local-edit (1)")
    expect(r.out).toContain("lib/d.ts")
    const j = cli("kit-diff.mjs", "--json")
    expect(j.code).toBe(1)
    expect(JSON.parse(j.out).summary["local-edit"]).toBe(1)
  })

  it("compares against a tag with --to", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "kit edit" }) })
    expect(
      statuses(diff({ kitDir: kit, panelDir: panel, ref: "v1.0.0" }))[
        "lib/b.ts"
      ]
    ).toBe("unchanged")
    expect(
      statuses(diff({ kitDir: kit, panelDir: panel, ref: "v1.1.0" }))[
        "lib/b.ts"
      ]
    ).toBe("upstream-changed")
  })

  it("flags a scaffold file whose template changed, without a status", () => {
    release("1.1.0", { "templates/notes.md": "new notes\n" })
    const d = diff({ kitDir: kit, panelDir: panel })
    expect(d.scaffold).toEqual([
      { path: "notes.md", from: "templates/notes.md", change: "changed" },
    ])
    expect(d.drift).toBe(false)
  })
})

describe("kit-sync", () => {
  it("applies a clean upstream update and rewrites the lock", () => {
    release(
      "1.1.0",
      { "lib/b.ts": lines("b", { 2: "kit edit" }), "lib/f.ts": lines("f") },
      (m) => {
        m.files["lib/f.ts"] = { class: "kit" }
      }
    )
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.copied).toEqual(["lib/b.ts"])
    expect(r.added).toEqual(["lib/f.ts"])
    expect(get(panel, "lib/b.ts")).toBe(lines("b", { 2: "kit edit" }))
    const l = lock()
    expect(l.version).toBe("1.1.0")
    expect(l.commit).toBe(git(kit, "rev-parse", "v1.1.0^{commit}"))
    expect(l.files["lib/f.ts"].sha256).toBe(sha256(Buffer.from(lines("f"))))
    expect(
      diff({ kitDir: kit, panelDir: panel }).files.every(
        (f: { status: string }) => f.status === "unchanged"
      )
    ).toBe(true)
  })

  it("merges a local edit and an upstream change three ways when they don't overlap", () => {
    release("1.1.0", { "lib/e.ts": lines("e", { 2: "kit edit" }) })
    put(panel, "lib/e.ts", lines("e", { 9: "panel edit" }))
    commitPanel("local edit")
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.merged).toEqual(["lib/e.ts"])
    expect(get(panel, "lib/e.ts")).toBe(
      lines("e", { 2: "kit edit", 9: "panel edit" })
    )
    // The lock holds the kit's file, so the panel's edit still shows.
    expect(statuses(diff({ kitDir: kit, panelDir: panel }))["lib/e.ts"]).toBe(
      "local-edit"
    )
  })

  it("leaves conflict markers when both sides changed the same lines", () => {
    release("1.1.0", { "lib/e.ts": lines("e", { 5: "kit edit" }) })
    put(panel, "lib/e.ts", lines("e", { 5: "panel edit" }))
    commitPanel("local edit")
    const r = cli("kit-sync.mjs")
    expect(r.code).toBe(1)
    expect(r.out).toContain("CONFLICT")
    const text = get(panel, "lib/e.ts")
    // The base section appears when git's merge.conflictStyle is diff3/zdiff3.
    expect(text).toMatch(
      /<<<<<<< panel\npanel edit\n(\|\|\|\|\|\|\| kit 1\.0\.0\ne line 5\n)?=======\nkit edit\n>>>>>>> kit 1\.1\.0/
    )
  })

  it("keeps a local edit the kit didn't touch, and warns", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "kit edit" }) })
    put(panel, "lib/d.ts", lines("d", { 1: "panel edit" }))
    commitPanel("local edit")
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.kept).toEqual(["lib/d.ts"])
    expect(get(panel, "lib/d.ts")).toBe(lines("d", { 1: "panel edit" }))
  })

  it("restores a missing file, deletes an untouched removed one", () => {
    release("1.1.0", { "lib/a.ts": null }, (m) => {
      delete m.files["lib/a.ts"]
    })
    unlinkSync(join(panel, "lib/c.ts"))
    commitPanel("drop c")
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.restored).toEqual(["lib/c.ts"])
    expect(r.deleted).toEqual(["lib/a.ts"])
    expect(existsSync(join(panel, "lib/a.ts"))).toBe(false)
    expect(lock().files["lib/a.ts"]).toBeUndefined()
  })

  it("never touches scaffold files, and lists the ones that changed upstream", () => {
    release("1.1.0", {
      "templates/notes.md": "new notes\n",
      "templates/config.ts": "changed\n",
    })
    put(panel, "notes.md", "the panel's own notes\n")
    commitPanel("own notes")
    const before = lock().files["notes.md"]
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(get(panel, "notes.md")).toBe("the panel's own notes\n")
    expect(get(panel, "config.ts")).toBe(
      'export const name = "demo" // kit 1.0.0\n'
    )
    expect(r.scaffold.map((s: { path: string }) => s.path)).toEqual([
      "config.ts",
      "notes.md",
    ])
    expect(lock().files["notes.md"]).toEqual(before)
  })

  it("prints the CHANGELOG entries between the two versions", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "x" }) })
    release("1.2.0", { "lib/b.ts": lines("b", { 2: "y" }) })
    const r = cli("kit-sync.mjs", "--to", "v1.2.0")
    expect(r.code).toBe(0)
    expect(r.out).toContain("## 1.2.0")
    expect(r.out).toContain("## 1.1.0")
    expect(r.out).not.toContain("## 1.0.0")
    expect(r.out).toContain("npm i --save-exact leftpad@1.0.0")
  })

  it("syncs to an older tag, and refuses a dirty kit HEAD or a dirty panel", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "x" }) })
    put(kit, "lib/b.ts", "uncommitted\n")
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(/uncommitted/)
    // A tag is read from git, so the dirty tree doesn't matter.
    expect(sync({ kitDir: kit, panelDir: panel, to: "v1.1.0" }).copied).toEqual(
      ["lib/b.ts"]
    )
    put(panel, "lib/b.ts", "half done\n")
    expect(() => sync({ kitDir: kit, panelDir: panel, to: "v1.0.0" })).toThrow(
      /panel has uncommitted/
    )
  })
})

describe("changelogBetween", () => {
  const text = CHANGELOG([
    ["2.0.0", "major"],
    ["1.10.0", "minor"],
    ["1.9.1", "patch"],
    ["1.0.0", "first"],
  ])

  it("takes the entries after `from` up to and including `to`, newest first", () => {
    expect(
      changelogBetween(text, "1.9.1", "2.0.0").map(
        (e: { version: string }) => e.version
      )
    ).toEqual(["2.0.0", "1.10.0"])
    expect(changelogBetween(text, "1.0.0", "1.9.1")[0].text).toBe(
      "## 1.9.1 — 2026-11-21\n\n- patch"
    )
    expect(changelogBetween(text, "2.0.0", "2.0.0")).toEqual([])
  })

  it("orders versions numerically", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBeGreaterThan(0)
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0)
  })
})
