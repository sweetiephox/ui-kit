// @vitest-environment node
/**
 * The hardening of the update tooling: each test builds a throwaway kit repo with tags
 * and a panel in os.tmpdir(), reproduces the finding, and checks the fix.
 */
import { execFileSync, spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  KitError,
  LOCK,
  checkRel,
  diff,
  install,
  packageSpecs,
  safePath,
  sha256,
  sync,
} from "../bin/kit-lib.mjs"

const BIN = join(process.cwd(), "bin")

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

function put(dir: string, path: string, text: string | Buffer) {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), text)
}
const get = (dir: string, path: string) => readFileSync(join(dir, path), "utf8")

const lines = (tag: string, edits: Record<number, string> = {}) =>
  Array.from(
    { length: 10 },
    (_, i) => edits[i + 1] ?? `${tag} line ${i + 1}`
  ).join("\n") + "\n"

type Manifest = {
  files: Record<string, unknown>
  remove?: string[]
  packages?: {
    dependencies: Record<string, string>
    devDependencies?: Record<string, string>
    remove?: string[]
  }
}

let root: string
let kit: string
let panel: string

function makeKit() {
  kit = join(root, "kit")
  mkdirSync(kit)
  git(kit, "init", "-q", "-b", "main")
  const files: Record<string, unknown> = {}
  for (const f of ["a", "b", "c", "d", "e"]) {
    put(kit, `lib/${f}.ts`, lines(f))
    files[`lib/${f}.ts`] = { class: "kit" }
  }
  put(kit, "templates/notes.md", "scaffold notes\n")
  files["notes.md"] = { class: "scaffold", from: "templates/notes.md" }
  put(
    kit,
    "kit.manifest.json",
    JSON.stringify({
      kit: "test/kit",
      packages: {
        dependencies: { leftpad: "1.0.0", "@scope/pkg": "2.3.4" },
        devDependencies: { tester: "0.1.0" },
        remove: ["oldcli"],
      },
      scripts: { test: "vitest run" },
      remove: ["junk.txt"],
      files,
    })
  )
  put(kit, "KIT_VERSION", "1.0.0\n")
  put(kit, "CHANGELOG.md", "# Changelog\n\n## 1.0.0 — 2026-11-21\n\n- first\n")
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", "v1.0.0")
  git(kit, "tag", "v1.0.0")
}

function editManifest(fn: (m: Manifest) => void) {
  const m = JSON.parse(get(kit, "kit.manifest.json"))
  fn(m)
  put(kit, "kit.manifest.json", JSON.stringify(m, null, 2))
}

function release(
  version: string,
  changes: Record<string, string | Buffer | null>,
  manifest?: (m: Manifest) => void,
  kitVersion = version
) {
  for (const [path, text] of Object.entries(changes)) {
    if (text === null) unlinkSync(join(kit, path))
    else put(kit, path, text)
  }
  if (manifest) editManifest(manifest)
  put(kit, "KIT_VERSION", `${kitVersion}\n`)
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "--allow-empty", "-m", `v${version}`)
  git(kit, "tag", `v${version}`)
}

function makePanel() {
  panel = join(root, "panel")
  mkdirSync(panel)
  git(panel, "init", "-q", "-b", "main")
  put(panel, "junk.txt", "from the scaffolder\n")
  put(
    panel,
    "package.json",
    JSON.stringify({
      name: "p",
      scripts: { dev: "next dev" },
      dependencies: { oldcli: "4.0.0" },
    })
  )
  install({ kitDir: kit, panelDir: panel, vars: { name: "demo" } })
  commitPanel("install")
}

function commitPanel(message: string) {
  git(panel, "add", "-A")
  git(panel, "commit", "-q", "--allow-empty", "-m", message)
}

/** A file outside the panel that nothing may touch. */
function victim(name = "victim.txt") {
  const file = join(root, name)
  writeFileSync(file, "precious\n")
  return file
}

const lockText = () => get(panel, LOCK)
const lock = () => JSON.parse(lockText())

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
  root = mkdtempSync(join(tmpdir(), "kit-tooling-test-"))
  makeKit()
  makePanel()
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("paths stay inside the panel", () => {
  it("checkRel refuses absolute paths, .., .git, backslashes, NUL, newlines and empty segments", () => {
    for (const bad of [
      "/etc/passwd",
      "../x",
      "a/../../x",
      "a\\b",
      "a\0b",
      "a\nb",
      "a//b",
      "a/",
      "./a",
      "",
      ".git/hooks/post-checkout",
      "sub/.GIT/config",
    ])
      expect(() => checkRel(bad), JSON.stringify(bad)).toThrow(KitError)
    expect(checkRel("app/api/[...path]/route.ts")).toBe(
      "app/api/[...path]/route.ts"
    )
    expect(checkRel(".dockerignore")).toBe(".dockerignore")
    expect(checkRel(".github/workflows/kit-diff.yml")).toBe(
      ".github/workflows/kit-diff.yml"
    )
  })

  it("refuses a manifest key that points outside, before writing anything", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "x" }) }, (m) => {
      m.files["../outside.txt"] = { class: "kit", from: "lib/a.ts" }
    })
    const before = lockText()
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(
      /refusing .*\.\.\/outside\.txt/
    )
    expect(existsSync(join(root, "outside.txt"))).toBe(false)
    expect(get(panel, "lib/b.ts")).toBe(lines("b"))
    expect(lockText()).toBe(before)
  })

  it("refuses a `from` outside the kit and a `remove` outside the panel", () => {
    const fresh = join(root, "fresh")
    mkdirSync(fresh)
    editManifest((m) => {
      m.files["x.md"] = { class: "scaffold", from: "../../etc/hosts" }
    })
    git(kit, "commit", "-qam", "bad from")
    expect(() => install({ kitDir: kit, panelDir: fresh })).toThrow(/"from"/)

    const v = victim()
    editManifest((m) => {
      delete m.files["x.md"]
      m.remove = ["../victim.txt"]
    })
    git(kit, "commit", "-qam", "bad remove")
    expect(() => install({ kitDir: kit, panelDir: fresh })).toThrow(/remove/)
    expect(existsSync(v)).toBe(true)
    expect(existsSync(join(fresh, "lib"))).toBe(false)
  })

  it("refuses a lock entry outside the panel and leaves the victim alone", () => {
    const v = victim()
    const l = lock()
    l.files["../victim.txt"] = {
      class: "kit",
      sha256: sha256(Buffer.from("precious\n")),
    }
    put(panel, LOCK, JSON.stringify(l))
    commitPanel("evil lock")
    release("1.1.0", {})
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(KitError)
    expect(get(root, "victim.txt")).toBe("precious\n")
    expect(existsSync(v)).toBe(true)
  })

  it("safePath resolves inside realpath(panel)", () => {
    expect(safePath(panel, "lib/a.ts").endsWith("/panel/lib/a.ts")).toBe(true)
    expect(() => safePath(panel, "../x")).toThrow(KitError)
  })
})

describe("never through a symlink", () => {
  it("refuses a symlinked directory in the panel", () => {
    const outside = join(root, "outside")
    mkdirSync(outside)
    for (const f of ["a", "b", "c", "d", "e"]) put(outside, `${f}.ts`, lines(f))
    rmSync(join(panel, "lib"), { recursive: true })
    symlinkSync(outside, join(panel, "lib"))
    commitPanel("lib is a link")
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "kit edit" }) })
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(/symlink/)
    expect(get(outside, "b.ts")).toBe(lines("b"))
  })

  it("refuses a symlinked file", () => {
    const v = victim()
    unlinkSync(join(panel, "lib/b.ts"))
    symlinkSync(v, join(panel, "lib/b.ts"))
    commitPanel("b is a link")
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "kit edit" }) })
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(/symlink/)
    expect(get(root, "victim.txt")).toBe("precious\n")
  })

  it("writes through a temp file and a rename, leaving no temp files", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "kit edit" }) })
    sync({ kitDir: kit, panelDir: panel })
    expect(get(panel, "lib/b.ts")).toBe(lines("b", { 2: "kit edit" }))
    expect(
      git(panel, "status", "--porcelain", "--untracked-files=all")
    ).not.toMatch(/kit-tmp/)
  })
})

describe("a file changing class keeps the panel's content", () => {
  it("kit → scaffold keeps the file and moves the lock entry", () => {
    put(panel, "lib/d.ts", lines("d", { 1: "panel edit" }))
    commitPanel("edit d")
    release("1.1.0", { "templates/d.ts": lines("d") }, (m) => {
      m.files["lib/d.ts"] = { class: "scaffold", from: "templates/d.ts" }
    })
    const st = diff({ kitDir: kit, panelDir: panel }).files.find(
      (f: { path: string }) => f.path === "lib/d.ts"
    )
    expect(st?.status).toBe("to-scaffold")
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.toScaffold).toEqual(["lib/d.ts"])
    expect(get(panel, "lib/d.ts")).toBe(lines("d", { 1: "panel edit" }))
    expect(lock().files["lib/d.ts"]).toMatchObject({
      class: "scaffold",
      from: "templates/d.ts",
    })
  })

  it("scaffold → kit with a customised file keeps it, saves <path>.kit, stays a conflict", () => {
    put(panel, "notes.md", "the panel's own notes\n")
    commitPanel("own notes")
    release("1.1.0", { "notes.md": "kit notes\n" }, (m) => {
      m.files["notes.md"] = { class: "kit" }
    })
    const r = cli("kit-sync.mjs")
    expect(r.code).toBe(1)
    expect(r.out).toContain("notes.md.kit")
    expect(get(panel, "notes.md")).toBe("the panel's own notes\n")
    expect(get(panel, "notes.md.kit")).toBe("kit notes\n")
    // The stale scaffold entry is kept (so it is reported again), never
    // turned into a kit entry with the wrong hash.
    expect(lock().files["notes.md"].class).toBe("scaffold")
    const d = diff({ kitDir: kit, panelDir: panel })
    expect(
      d.files.find((f: { path: string }) => f.path === "notes.md")
    ).toMatchObject({ status: "collision", was: "scaffold" })
  })

  it("scaffold → kit with the kit's content adopts it", () => {
    put(panel, "notes.md", "kit notes\n")
    commitPanel("notes = kit")
    release("1.1.0", { "notes.md": "kit notes\n" }, (m) => {
      m.files["notes.md"] = { class: "kit" }
    })
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.adopted).toEqual(["notes.md"])
    expect(lock().files["notes.md"]).toEqual({
      class: "kit",
      sha256: sha256(Buffer.from("kit notes\n")),
    })
  })
})

describe("sync is all or nothing", () => {
  it("a failure while planning leaves every file and the lock unchanged", () => {
    const v = victim()
    // a.ts would be copied; f.ts collides, and its side file path is a link.
    put(panel, "lib/f.ts", "the panel's f\n")
    symlinkSync(v, join(panel, "lib/f.ts.kit"))
    commitPanel("own f")
    release(
      "1.1.0",
      { "lib/a.ts": lines("a", { 1: "kit edit" }), "lib/f.ts": lines("f") },
      (m) => {
        m.files["lib/f.ts"] = { class: "kit" }
      }
    )
    const before = lockText()
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(/symlink/)
    expect(get(panel, "lib/a.ts")).toBe(lines("a"))
    expect(lockText()).toBe(before)
    expect(get(root, "victim.txt")).toBe("precious\n")
  })

  it("a binary conflict keeps the panel's file and saves the kit's as <path>.kit", () => {
    put(panel, "lib/e.ts", lines("e", { 9: "panel edit" }))
    commitPanel("edit e")
    const bin = Buffer.from([0x50, 0x00, 0x01, 0x02])
    release("1.1.0", { "lib/e.ts": bin, "lib/b.ts": lines("b", { 2: "x" }) })
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.copied).toEqual(["lib/b.ts"])
    expect(r.sideFiles).toEqual([
      { path: "lib/e.ts", side: "lib/e.ts.kit", reason: "binary" },
    ])
    expect(get(panel, "lib/e.ts")).toBe(lines("e", { 9: "panel edit" }))
    expect(readFileSync(join(panel, "lib/e.ts.kit")).equals(bin)).toBe(true)
    expect(lock().version).toBe("1.1.0")
  })
})

describe("a new kit file over an existing panel file", () => {
  it("keeps a different panel file and saves the kit's beside it", () => {
    put(panel, "lib/f.ts", "the panel's f\n")
    commitPanel("own f")
    release("1.1.0", { "lib/f.ts": lines("f") }, (m) => {
      m.files["lib/f.ts"] = { class: "kit" }
    })
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.collided).toEqual(["lib/f.ts"])
    expect(r.added).toEqual([])
    expect(get(panel, "lib/f.ts")).toBe("the panel's f\n")
    expect(get(panel, "lib/f.ts.kit")).toBe(lines("f"))
    expect(lock().files["lib/f.ts"]).toBeUndefined()
  })

  it("adopts an identical panel file", () => {
    put(panel, "lib/f.ts", lines("f"))
    commitPanel("f = kit")
    release("1.1.0", { "lib/f.ts": lines("f") }, (m) => {
      m.files["lib/f.ts"] = { class: "kit" }
    })
    const r = sync({ kitDir: kit, panelDir: panel })
    expect(r.adopted).toEqual(["lib/f.ts"])
    expect(existsSync(join(panel, "lib/f.ts.kit"))).toBe(false)
    expect(lock().files["lib/f.ts"].class).toBe("kit")
  })

  it("refuses a panel that is not a git work tree unless --allow-dirty", () => {
    rmSync(join(panel, ".git"), { recursive: true })
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "x" }) })
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(
      /not a git work tree/
    )
    expect(
      sync({ kitDir: kit, panelDir: panel, allowDirty: true }).copied
    ).toEqual(["lib/b.ts"])
  })
})

describe("package specs", () => {
  it("rejects names and versions that are not plain name + exact X.Y.Z", () => {
    const bad: [string, string][] = [
      ["react", "19.3.1 evil-pkg@latest"],
      ["react", "^19.3.1"],
      ["react", "latest"],
      ["react", "github:evil/react"],
      ["npm:react", "1.0.0"],
      ["github:evil/x", "1.0.0"],
      ["evil pkg", "1.0.0"],
      ["../x", "1.0.0"],
      ["-g", "1.0.0"],
      ["React", "1.0.0"],
    ]
    for (const [name, version] of bad)
      expect(
        () => packageSpecs({ packages: { dependencies: { [name]: version } } }),
        `${name}@${version}`
      ).toThrow(KitError)
    expect(
      packageSpecs({
        packages: {
          dependencies: { "@base-ui/react": "1.9.0", "lucide-react": "1.55.0" },
        },
      }).dependencies
    ).toEqual(["@base-ui/react@1.9.0", "lucide-react@1.55.0"])
  })

  it("an invalid package aborts install before any file is written", () => {
    const fresh = join(root, "fresh")
    mkdirSync(fresh)
    editManifest((m) => {
      m.packages!.dependencies.react = "19.3.1 evil-pkg@latest"
    })
    git(kit, "commit", "-qam", "bad pkg")
    expect(() => install({ kitDir: kit, panelDir: fresh })).toThrow(/react/)
    expect(existsSync(join(fresh, "lib"))).toBe(false)
  })

  it("kit-packages reads the manifest at the lock's commit and passes one argv entry per spec", () => {
    const record = join(root, "npm-calls.jsonl")
    const npm = join(root, "fake-npm")
    writeFileSync(
      npm,
      `#!/usr/bin/env node\nrequire("fs").appendFileSync(${JSON.stringify(record)}, JSON.stringify(process.argv.slice(2)) + "\\n")\n`
    )
    chmodSync(npm, 0o755)
    // An uncommitted manifest change in the kit's working tree is ignored.
    editManifest((m) => {
      m.packages!.dependencies["evil"] = "6.6.6"
    })
    const r = cli("kit-packages.mjs", "--npm", npm)
    expect(r.err).toBe("")
    expect(r.code).toBe(0)
    const calls = readFileSync(record, "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l))
    expect(calls).toEqual([
      ["i", "--save-exact", "leftpad@1.0.0", "@scope/pkg@2.3.4"],
      ["i", "-D", "--save-exact", "tester@0.1.0"],
      // packages.remove: the panel still has it (a fake npm leaves it there).
      ["uninstall", "oldcli"],
    ])
    expect(JSON.parse(get(panel, "package.json")).scripts).toEqual({
      dev: "next dev",
      test: "vitest run",
    })
    expect(get(panel, ".gitignore")).toMatch(/^secrets\/$/m)
    // Run twice: the line is not added again.
    cli("kit-packages.mjs", "--npm", npm)
    expect(get(panel, ".gitignore").match(/^secrets\/$/gm)).toHaveLength(1)
  })
})

describe("low: versions, tags, corrupt lock", () => {
  it("refuses a downgrade unless --allow-downgrade", () => {
    release("1.1.0", { "lib/b.ts": lines("b", { 2: "x" }) })
    sync({ kitDir: kit, panelDir: panel, to: "v1.1.0" })
    commitPanel("1.1.0")
    expect(() => sync({ kitDir: kit, panelDir: panel, to: "v1.0.0" })).toThrow(
      /older/
    )
    expect(
      sync({ kitDir: kit, panelDir: panel, to: "v1.0.0", allowDowngrade: true })
        .downgrade
    ).toBe(true)
    expect(lock().version).toBe("1.0.0")
  })

  it("--to must be an existing vX.Y.Z tag whose KIT_VERSION matches", () => {
    expect(() => sync({ kitDir: kit, panelDir: panel, to: "main" })).toThrow(
      /release tag/
    )
    expect(() => sync({ kitDir: kit, panelDir: panel, to: "v9.9.9" })).toThrow(
      /no tag/
    )
    release("1.2.0", {}, undefined, "1.1.0")
    expect(() => sync({ kitDir: kit, panelDir: panel, to: "v1.2.0" })).toThrow(
      /disagree/
    )
  })

  it("a corrupt lock is a KitError, not a stack trace", () => {
    put(panel, LOCK, "{ not json")
    commitPanel("corrupt")
    expect(() => diff({ kitDir: kit, panelDir: panel })).toThrow(KitError)
    const r = cli("kit-diff.mjs")
    expect(r.code).toBe(2)
    expect(r.err).toMatch(/not valid JSON/)
    expect(r.err).not.toMatch(/at .*\.mjs/)
  })
})
