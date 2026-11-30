// @vitest-environment node
/**
 * kit.manifest.json can't drift from the tree: every kit directory's files
 * are listed, every listed file exists, the packages a kit file imports are
 * the ones new-panel installs, and the version is the same in all its homes.
 */
import { builtinModules } from "node:module"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

type Entry = { class: "kit" | "scaffold"; from?: string; template?: boolean }
type Manifest = {
  kit: string
  packages: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
    /** Packages a panel must not have (bin/kit-packages uninstalls them). */
    remove?: string[]
  }
  scripts: Record<string, string>
  remove: string[]
  files: Record<string, Entry>
  /** Opt-in starter code (`bin/new-panel --example <name>`): panel path → source. */
  examples?: Record<string, Record<string, { from: string }>>
}

const manifest: Manifest = JSON.parse(readFileSync("kit.manifest.json", "utf8"))
const entries = Object.entries(manifest.files)
const kitPaths = entries.filter(([, e]) => e.class === "kit").map(([p]) => p)
const read = (p: string) => readFileSync(p, "utf8")

describe("kit.manifest.json", () => {
  it("every listed file exists", () => {
    const missing = entries
      .map(([p, e]) => e.from ?? p)
      .filter((p) => !existsSync(p))
    expect(missing).toEqual([])
  })

  it("lists every file of the kit's own directories as a kit file", () => {
    const dirs = ["components/kit", "components/ui", "hooks"]
    const onDisk = dirs.flatMap((d) =>
      readdirSync(d)
        .filter((f) => /\.(tsx?|css)$/.test(f))
        .map((f) => join(d, f))
    )
    expect(onDisk.filter((p) => manifest.files[p]?.class !== "kit")).toEqual([])
  })

  it("lists every template as a scaffold or example source", () => {
    const examples = Object.values(manifest.examples ?? {}).flatMap((files) =>
      Object.values(files).map((f) => f.from)
    )
    const sources = new Set([...entries.map(([, e]) => e.from), ...examples])
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((f) =>
        f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)]
      )
    expect(walk("templates").filter((p) => !sources.has(p))).toEqual([])
  })

  it("never gives a panel showcase code", () => {
    const showcase = kitPaths.filter((p) =>
      /^(app\/\(docs\)|app\/demo|app\/mock-backend|components\/(docs|examples|icons)|lib\/demo-)/.test(
        p
      )
    )
    expect(showcase).toEqual([])
  })

  it("installs every package a kit or scaffold file imports, at the kit's exact version", () => {
    const lock = JSON.parse(read("package-lock.json")).packages
    const all = {
      ...manifest.packages.dependencies,
      ...manifest.packages.devDependencies,
    }
    for (const [name, version] of Object.entries(all))
      expect(`${name}@${lock[`node_modules/${name}`]?.version}`).toBe(
        `${name}@${version}`
      )

    const builtin = new Set(builtinModules)
    const imported = entries
      .map(([p, e]) => e.from ?? p)
      .filter((p) => /\.(tsx?|mjs)$/.test(p))
      .flatMap((p) =>
        [
          ...read(p).matchAll(
            /(?:from|import)\s+"([^".@/][^"]*|@[^/"]+\/[^"]+)"/g
          ),
        ].map((m) => m[1])
      )
      .filter((s) => !s.startsWith("node:") && !builtin.has(s))
      // Next resolves "server-only" itself; "@/…" is the panel's own alias.
      .filter((s) => s !== "server-only")
      .map((s) =>
        s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0]
      )
    // eslint, tailwindcss and typescript come with every `shadcn create` project.
    const fromScaffolder = new Set(["eslint", "tailwindcss", "typescript"])
    const notInstalled = [...new Set(imported)].filter(
      (s) => !(s in all) && !fromScaffolder.has(s)
    )
    expect(notInstalled).toEqual([])
  })
})

describe("the kit version", () => {
  const version = read("KIT_VERSION").trim()

  it("is semver, and package.json says the same", () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(JSON.parse(read("package.json")).version).toBe(version)
  })

  it("has a CHANGELOG entry, the newest one", () => {
    const first = /^## (\d+\.\d+\.\d+) — \d{4}-\d{2}-\d{2}$/m.exec(
      read("CHANGELOG.md")
    )
    expect(first?.[1]).toBe(version)
  })

  it("every major entry after 1.0.0 has a Migration section", () => {
    const entries = read("CHANGELOG.md")
      .split(/^(?=## \d)/m)
      .slice(1)
    const majors = entries.filter(
      (e) => /^## (\d+)\.0\.0/.test(e) && !e.startsWith("## 1.0.0")
    )
    expect(majors.filter((e) => !/^### Migration/m.test(e))).toEqual([])
  })
})

describe("CLAUDE.md and AGENTS.md", () => {
  it("are byte-identical, here and in the panel templates", () => {
    expect(read("AGENTS.md")).toBe(read("CLAUDE.md"))
    expect(read("templates/project/AGENTS.md")).toBe(
      read("templates/project/CLAUDE.md")
    )
  })

  it("carry the block next dev writes, so it never rewrites AGENTS.md alone", () => {
    for (const f of ["AGENTS.md", "templates/project/AGENTS.md"])
      expect(read(f)).toContain(
        "<!-- BEGIN:nextjs-agent-rules -->\n\n## This is NOT the Next.js you know"
      )
  })
})
