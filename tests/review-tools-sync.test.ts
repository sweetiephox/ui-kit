// @vitest-environment node
/**
 * Install and sync tooling against real git (bin/kit-lib.mjs and the CLIs):
 * side files never overwrite a panel file, a sync error writes nothing, a
 * directory in the way stops before any write, a deleted kit file is drift,
 * new-panel resumes an interrupted run, and the release check.
 */
import { execFileSync, spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { LOCK, PENDING, install, releaseCheck, sync } from "../bin/kit-lib.mjs"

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
function put(dir: string, path: string, text: string) {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), text)
}
const get = (dir: string, path: string) => readFileSync(join(dir, path), "utf8")

let root: string
let kit: string
let panel: string

type Manifest = {
  kit: string
  packages: Record<string, unknown>
  files: Record<string, unknown>
  examples?: Record<string, Record<string, { from: string }>>
}

function makeKit() {
  kit = join(root, "kit")
  mkdirSync(kit)
  git(kit, "init", "-q", "-b", "main")
  put(kit, "lib/a.ts", "a v1\n")
  put(kit, "lib/b.ts", "b v1\n")
  put(kit, "templates/notes.md", "notes\n")
  put(kit, "templates/examples/list/lib/items.ts", "items\n")
  const manifest: Manifest = {
    kit: "test/kit",
    packages: { dependencies: { leftpad: "1.0.0" } },
    files: {
      "lib/a.ts": { class: "kit" },
      "lib/b.ts": { class: "kit" },
      "notes.md": { class: "scaffold", from: "templates/notes.md" },
    },
    examples: {
      list: {
        "lib/items.ts": { from: "templates/examples/list/lib/items.ts" },
      },
    },
  }
  put(kit, "kit.manifest.json", JSON.stringify(manifest, null, 2))
  put(kit, "KIT_VERSION", "1.0.0\n")
  put(kit, "package.json", JSON.stringify({ version: "1.0.0" }))
  put(kit, "CHANGELOG.md", "# Changelog\n\n## 1.0.0 — 2026-11-21\n\n- first\n")
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", "v1.0.0")
  git(kit, "tag", "v1.0.0")
}

function release(
  version: string,
  changes: Record<string, string | null>,
  manifest?: (m: Manifest) => void,
  { major = false } = {}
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
  put(
    kit,
    "CHANGELOG.md",
    get(kit, "CHANGELOG.md").replace(
      "# Changelog\n\n",
      `# Changelog\n\n## ${version} — 2026-11-22\n\n- release ${version}\n${major ? "\n### Migration\n\n- nothing\n" : ""}\n`
    )
  )
  put(kit, "KIT_VERSION", `${version}\n`)
  put(kit, "package.json", JSON.stringify({ version }))
  git(kit, "add", "-A")
  git(kit, "commit", "-q", "-m", `v${version}`)
  git(kit, "tag", `v${version}`)
}

function makePanel() {
  panel = join(root, "panel")
  mkdirSync(panel)
  git(panel, "init", "-q", "-b", "main")
  put(panel, "package.json", JSON.stringify({ dependencies: {} }))
  install({ kitDir: kit, panelDir: panel, vars: {} })
  commitPanel("install")
}
function commitPanel(message: string) {
  git(panel, "add", "-A")
  git(panel, "commit", "-q", "--allow-empty", "-m", message)
}

/** Every file under a dir (relative paths), for "nothing changed" checks. */
function tree(dir: string): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (at: string) => {
    for (const e of readdirSync(join(dir, at), { withFileTypes: true })) {
      const rel = at ? `${at}/${e.name}` : e.name
      if (rel === ".git") continue
      if (e.isDirectory()) walk(rel)
      else out[rel] = readFileSync(join(dir, rel)).toString("base64")
    }
  }
  walk("")
  return out
}

function cli(script: string, ...args: string[]) {
  const r = spawnSync("node", [join(BIN, script), ...args], {
    encoding: "utf8",
  })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "review-tools-"))
  makeKit()
  makePanel()
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe(
  "side files never overwrite a panel file (finding 4)",
  { timeout: 30_000 },
  () => {
    const adoptNew = () =>
      release("1.1.0", { "new.txt": "kit's new\n" }, (m) => {
        m.files["new.txt"] = { class: "kit" }
      })

    it("keeps an existing different <path>.kit and writes <path>.2.kit", () => {
      put(panel, "new.txt", "panel's own\n")
      put(panel, "new.txt.kit", "someone's resolution\n")
      commitPanel("own files")
      adoptNew()
      const r = sync({ kitDir: kit, panelDir: panel })
      expect(get(panel, "new.txt")).toBe("panel's own\n")
      expect(get(panel, "new.txt.kit")).toBe("someone's resolution\n")
      expect(get(panel, "new.txt.2.kit")).toBe("kit's new\n")
      expect(r.sideFiles).toEqual([
        {
          path: "new.txt",
          side: "new.txt.2.kit",
          reason: "collision",
          taken: ["new.txt.kit"],
        },
      ])
      const out = cli("kit-sync.mjs", panel, "--kit", kit, "--allow-dirty")
      expect(out.code).toBe(1)
    })

    it("reuses a <path>.kit that already holds the kit's file", () => {
      put(panel, "new.txt", "panel's own\n")
      put(panel, "new.txt.kit", "kit's new\n")
      commitPanel("own files")
      adoptNew()
      const r = sync({ kitDir: kit, panelDir: panel })
      expect(r.sideFiles).toEqual([
        {
          path: "new.txt",
          side: "new.txt.kit",
          reason: "collision",
          reused: true,
        },
      ])
      expect(existsSync(join(panel, "new.txt.2.kit"))).toBe(false)
    })

    it("never picks a name the kit itself writes in the same plan", () => {
      put(panel, "new.txt", "panel's own\n")
      commitPanel("own file")
      // The release adds new.txt AND a kit file literally named new.txt.kit.
      release(
        "1.1.0",
        { "new.txt": "kit's new\n", "new.txt.kit": "a real kit file\n" },
        (m) => {
          m.files["new.txt"] = { class: "kit" }
          m.files["new.txt.kit"] = { class: "kit" }
        }
      )
      const r = sync({ kitDir: kit, panelDir: panel })
      expect(get(panel, "new.txt.kit")).toBe("a real kit file\n")
      expect(get(panel, "new.txt.2.kit")).toBe("kit's new\n")
      expect(r.sideFiles).toMatchObject([{ side: "new.txt.2.kit" }])
    })
  }
)

describe("a sync error writes nothing (finding 30)", () => {
  it("invalid package.json: every file and the lock stay byte-identical", () => {
    put(panel, "package.json", "{ not json")
    commitPanel("break package.json")
    release("1.1.0", { "lib/a.ts": "a v2\n" })
    const before = tree(panel)
    expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(
      /package\.json is not valid JSON/
    )
    expect(tree(panel)).toEqual(before)
  })
})

describe("a directory in the way stops before any write (finding 31)", () => {
  it("install: refuses, and writes no kit file and no lock", () => {
    const fresh = join(root, "fresh")
    mkdirSync(join(fresh, "lib/b.ts"), { recursive: true })
    expect(() => install({ kitDir: kit, panelDir: fresh, vars: {} })).toThrow(
      /lib\/b\.ts.*directory is in the way/
    )
    expect(existsSync(join(fresh, "lib/a.ts"))).toBe(false)
    expect(existsSync(join(fresh, LOCK))).toBe(false)
    expect(readdirSync(join(fresh, "lib"))).toEqual(["b.ts"]) // no temp files
  })

  it("sync: a directory where a file goes is refused before anything moves", () => {
    release("1.1.0", { "lib/a.ts": "a v2\n", "lib/b.ts": "b v2\n" })
    rmSync(join(panel, "lib/b.ts"))
    mkdirSync(join(panel, "lib/b.ts"))
    const before = tree(panel)
    expect(() =>
      sync({ kitDir: kit, panelDir: panel, allowDirty: true })
    ).toThrow(/lib\/b\.ts.*(not a regular file|directory is in the way)/)
    expect(tree(panel)).toEqual(before) // a.ts not copied, the lock unchanged
  })
})

describe("a failure after the first rename rolls the plan back (finding 31)", () => {
  it.skipIf(process.getuid?.() === 0)(
    "a delete that fails restores the files already renamed, and the lock",
    () => {
      release("1.1.0", { "lib/sub/x.ts": "x\n" }, (m) => {
        m.files["lib/sub/x.ts"] = { class: "kit" }
      })
      sync({ kitDir: kit, panelDir: panel })
      commitPanel("sync 1.1.0")
      // 1.2.0 changes a.ts and drops sub/x.ts, whose directory can't be written.
      release("1.2.0", { "lib/a.ts": "a v2\n", "lib/sub/x.ts": null }, (m) => {
        delete m.files["lib/sub/x.ts"]
      })
      const before = tree(panel)
      chmodSync(join(panel, "lib/sub"), 0o555)
      try {
        expect(() => sync({ kitDir: kit, panelDir: panel })).toThrow(
          /EACCES|permission/i
        )
      } finally {
        chmodSync(join(panel, "lib/sub"), 0o755)
      }
      expect(tree(panel)).toEqual(before)
    }
  )
})

describe("a deleted kit file is drift (finding 32)", () => {
  it("kit-diff exits 1 on missing, 0 on a file the kit dropped", () => {
    unlinkSync(join(panel, "lib/a.ts"))
    const r = cli("kit-diff.mjs", panel, "--kit", kit, "--to", "v1.0.0")
    expect(r.code).toBe(1)
    expect(r.out).toContain("missing (1)")
    expect(r.out).toContain("drift: 1 missing.")
    commitPanel("delete a")
    git(panel, "checkout", "-q", "HEAD~1", "--", "lib/a.ts")
    release("1.1.0", { "lib/a.ts": null }, (m) => {
      delete m.files["lib/a.ts"]
    })
    const dropped = cli("kit-diff.mjs", panel, "--kit", kit, "--to", "v1.1.0")
    expect(dropped.out).toContain("removed-in-kit (1)")
    expect(dropped.code).toBe(0)
  })
})

describe(
  "new-panel resumes an interrupted run (finding 29)",
  { timeout: 30_000 },
  () => {
    let fresh: string
    let npm: string
    const record = () => join(root, "npm-calls.jsonl")

    beforeEach(() => {
      fresh = join(root, "fresh")
      mkdirSync(fresh)
      put(fresh, "package.json", JSON.stringify({ dependencies: {} }))
      npm = join(root, "fake-npm")
    })
    const fakeNpm = (fail: boolean) => {
      writeFileSync(
        npm,
        `#!/usr/bin/env node\nrequire("fs").appendFileSync(${JSON.stringify(record())}, JSON.stringify(process.argv.slice(2)) + "\\n")\n${fail ? "process.exit(3)\n" : ""}`
      )
      chmodSync(npm, 0o755)
    }
    const newPanel = (...extra: string[]) =>
      cli(
        "kit-new-panel.mjs",
        fresh,
        "--name",
        "demo",
        "--port",
        "3100",
        "--kit",
        kit,
        "--npm",
        npm,
        ...extra
      )

    it("a failed package step leaves a run record; the same command finishes it", () => {
      fakeNpm(true)
      const first = newPanel("--example", "list")
      expect(first.code).toBe(2)
      expect(first.err).toMatch(/packages: kit-packages failed/)
      expect(first.err).toMatch(/run the same new-panel command again/)
      expect(existsSync(join(fresh, LOCK))).toBe(true)
      const pending = JSON.parse(get(fresh, PENDING))
      expect(pending).toMatchObject({ done: ["install"], example: "list" })

      // The kit moves on meanwhile: the resumed run stays on the first commit.
      release("1.1.0", { "lib/a.ts": "a v2\n" })
      fakeNpm(false)
      const second = newPanel("--example", "list")
      expect(second.err).toBe("")
      expect(second.code).toBe(0)
      expect(second.out).toMatch(/resuming an unfinished run/)
      expect(existsSync(join(fresh, PENDING))).toBe(false)
      expect(get(fresh, "lib/a.ts")).toBe("a v1\n")
      expect(JSON.parse(get(fresh, LOCK)).version).toBe("1.0.0")
      expect(get(fresh, "lib/items.ts")).toBe("items\n")

      // Finished: a third run is refused (kit-sync from here on).
      const third = newPanel("--example", "list")
      expect(third.code).toBe(2)
      expect(third.err).toMatch(/already has \.kit\/lock\.json/)
    })

    it("a resumed run must use the same arguments", () => {
      fakeNpm(true)
      newPanel()
      fakeNpm(false)
      const other = newPanel("--example", "list")
      expect(other.code).toBe(2)
      expect(other.err).toMatch(/unfinished new-panel run with example null/)
    })

    it("an unknown example or a taken example file stops before anything is written", () => {
      fakeNpm(false)
      const unknown = newPanel("--example", "nope")
      expect(unknown.code).toBe(2)
      expect(unknown.err).toMatch(/no example "nope"; it has: list/)
      put(fresh, "lib/items.ts", "mine\n")
      const taken = newPanel("--example", "list")
      expect(taken.code).toBe(2)
      expect(taken.err).toMatch(/already has lib\/items\.ts/)
      expect(Object.keys(tree(fresh)).sort()).toEqual([
        "lib/items.ts",
        "package.json",
      ])
      expect(existsSync(record())).toBe(false) // npm never ran
    })
  }
)

describe("release check (finding 6)", { timeout: 30_000 }, () => {
  it("passes for an agreeing tag, and on HEAD before tagging", () => {
    expect(releaseCheck({ kitDir: kit, tag: "v1.0.0" }).problems).toEqual([])
    const head = releaseCheck({ kitDir: kit })
    expect(head.problems).toEqual([])
    expect(cli("release-check.mjs", "v1.0.0", "--kit", kit).code).toBe(0)
  })

  it("flags a package.json, CHANGELOG or tag that disagrees", () => {
    put(kit, "KIT_VERSION", "1.1.0\n")
    git(kit, "commit", "-qam", "bump only KIT_VERSION")
    const r = releaseCheck({ kitDir: kit })
    expect(r.problems.join("\n")).toMatch(/package\.json version is "1\.0\.0"/)
    expect(r.problems.join("\n")).toMatch(
      /newest CHANGELOG\.md entry is 1\.0\.0/
    )
    git(kit, "tag", "v1.2.0")
    const tagged = releaseCheck({ kitDir: kit, tag: "v1.2.0" })
    expect(tagged.problems.join("\n")).toMatch(
      /tag v1\.2\.0 has KIT_VERSION 1\.1\.0/
    )
    const out = cli("release-check.mjs", "v1.2.0", "--kit", kit)
    expect(out.code).toBe(1)
  })

  it("wants a Migration section for a major, and a tag on main", () => {
    release("2.0.0", { "lib/a.ts": "a v2\n" })
    expect(
      releaseCheck({ kitDir: kit, tag: "v2.0.0" }).problems.join("\n")
    ).toMatch(/major release without a "### Migration"/)
    git(kit, "checkout", "-q", "-b", "side", "v1.0.0")
    release("1.0.1", { "lib/a.ts": "a side\n" })
    git(kit, "checkout", "-q", "main")
    expect(
      releaseCheck({ kitDir: kit, tag: "v1.0.1" }).problems.join("\n")
    ).toMatch(/is not on main/)
  })

  it("compares the remote's tag with the local one", () => {
    const remote = join(root, "remote.git")
    git(root, "init", "-q", "--bare", remote)
    git(kit, "remote", "add", "origin", remote)
    expect(
      releaseCheck({ kitDir: kit, tag: "v1.0.0", remote: "origin" }).problems
    ).toEqual(["origin has no tag v1.0.0: push it (git push origin v1.0.0)"])
    git(kit, "push", "-q", "origin", "main", "v1.0.0")
    expect(
      releaseCheck({ kitDir: kit, tag: "v1.0.0", remote: "origin" }).problems
    ).toEqual([])
  })
})
