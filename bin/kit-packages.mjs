#!/usr/bin/env node
// The package step of bin/new-panel (docs/new-panel.md): install the kit's
// npm packages in a panel at their exact versions, add the manifest's
// package.json scripts, and make sure .gitignore keeps secrets/ out.
//
//   bin/kit-packages.mjs <panel-dir> [--kit <kit-dir>] [--npm <npm>]
//
// The manifest is read from the kit at the commit in the panel's
// .kit/lock.json (the commit kit-install just copied), never from the
// working tree. Every package name and version is checked (plain npm name,
// exact X.Y.Z) before npm runs, and each spec is one argv entry.
import { spawnSync } from "node:child_process"
import { realpathSync } from "node:fs"

import {
  KIT_DIR,
  KitError,
  kitAt,
  main,
  packageRemovals,
  packageSpecs,
  parseArgs,
  readLock,
  readPanelFile,
  writePanelFile,
} from "./kit-lib.mjs"

const SCRIPT_NAME = /^[a-z][a-z0-9:_-]*$/

main((argv) => {
  const args = parseArgs(argv, { options: ["kit", "npm"] })
  const [panelDir] = args._
  if (!panelDir) throw new KitError("usage: kit-packages <panel-dir>")
  const lock = readLock(panelDir)
  const kit = kitAt(args.kit ?? KIT_DIR, lock.commit)
  const specs = packageSpecs(kit.manifest)
  const removals = packageRemovals(kit.manifest)
  const scripts = kit.manifest.scripts ?? {}
  for (const [name, cmd] of Object.entries(scripts))
    if (!SCRIPT_NAME.test(name) || typeof cmd !== "string")
      throw new KitError(
        `kit.manifest.json: invalid script ${JSON.stringify(name)}`
      )

  const cwd = realpathSync(panelDir)
  const npm = (extra, list) => {
    if (!list.length) return
    const r = spawnSync(
      args.npm ?? "npm",
      ["i", ...extra, "--save-exact", ...list],
      {
        cwd,
        stdio: ["ignore", "ignore", "inherit"],
      }
    )
    if (r.status !== 0)
      throw new KitError(
        `npm i ${extra.join(" ")} failed (exit ${r.status ?? r.error?.message})`
      )
  }
  npm([], specs.dependencies)
  npm(["-D"], specs.devDependencies)

  const readPkg = () => {
    const buf = readPanelFile(panelDir, "package.json")
    if (!buf) throw new KitError(`${panelDir} has no package.json`)
    try {
      return JSON.parse(buf.toString("utf8"))
    } catch (err) {
      throw new KitError(`package.json is not valid JSON: ${err.message}`)
    }
  }
  // Packages the kit dropped (the shadcn CLI a fresh project depends on, …).
  const before = readPkg()
  const gone = removals.filter(
    (name) => before.dependencies?.[name] ?? before.devDependencies?.[name]
  )
  if (gone.length) {
    const r = spawnSync(args.npm ?? "npm", ["uninstall", ...gone], {
      cwd,
      stdio: ["ignore", "ignore", "inherit"],
    })
    if (r.status !== 0)
      throw new KitError(
        `npm uninstall failed (exit ${r.status ?? r.error?.message})`
      )
  }

  const pkg = readPkg()
  pkg.scripts = { ...pkg.scripts, ...scripts }
  writePanelFile(panelDir, "package.json", JSON.stringify(pkg, null, 2) + "\n")

  // compose.yml reads secrets/panel.env: it must never be committed.
  const ignore = readPanelFile(panelDir, ".gitignore")?.toString("utf8") ?? ""
  const has = ignore
    .split(/\r?\n/)
    .some((l) =>
      ["secrets/", "/secrets/", "secrets", "/secrets"].includes(l.trim())
    )
  if (!has) {
    const sep = ignore === "" || ignore.endsWith("\n") ? "" : "\n"
    writePanelFile(
      panelDir,
      ".gitignore",
      `${ignore}${sep}\n# panel secrets (compose env_file)\nsecrets/\n`
    )
    console.log("added secrets/ to .gitignore")
  }
  console.log(
    `installed ${specs.dependencies.length} dependencies, ${specs.devDependencies.length} devDependencies; removed ${gone.length}; scripts: ${Object.keys(scripts).join(", ") || "none"}`
  )
})
