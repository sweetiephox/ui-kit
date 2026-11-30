#!/usr/bin/env node
// Update a panel to a kit release (docs/kit-sync.md).
//
//   bin/kit-sync.mjs <panel-dir> [--to vX.Y.Z] [--allow-dirty] [--allow-downgrade]
//
// --to: a release tag vX.Y.Z whose KIT_VERSION matches it (default: this
// checkout's HEAD, which must be clean). Kit files: upstream-changed →
// copied, new-in-kit → added, missing → restored, conflict → three-way merge
// (git merge-file; markers left where it can't; a binary file is kept and
// the kit's saved as <path>.kit), collision (the kit now owns a path where
// the panel has its own file) → kept, the kit's saved as <path>.kit (or
// <path>.2.kit, … when the panel already has a different <path>.kit: an
// existing panel file is never overwritten),
// local-edit → kept, with a warning, to-scaffold → kept, now the panel's.
// Scaffold files are never changed. Everything is computed and checked
// first (merges, side-file names, package.json, every destination) and
// written only if all of it worked; .kit/lock.json is written last, and a
// failed rename rolls back the ones before it. Then
// the CHANGELOG entries between the two versions are printed. Exits 1 if
// conflict markers or .kit side files were left, 2 on an error, else 0.
import { KIT_DIR, KitError, main, parseArgs, sync } from "./kit-lib.mjs"

main((argv) => {
  const args = parseArgs(argv, {
    flags: ["allow-dirty", "allow-downgrade"],
    options: ["to", "kit"],
  })
  const [panelDir] = args._
  if (!panelDir) throw new KitError("usage: kit-sync <panel-dir> [--to vX.Y.Z]")
  const r = sync({
    kitDir: args.kit ?? KIT_DIR,
    panelDir,
    to: args.to,
    allowDirty: args["allow-dirty"],
    allowDowngrade: args["allow-downgrade"],
  })
  const short = (c) => c.slice(0, 7)
  console.log(
    `kit ${r.from.version} (${short(r.from.commit)}) → ${r.to.version} (${short(r.to.commit)})${r.downgrade ? "  [downgrade]" : ""}`
  )
  const list = (title, paths) => {
    if (!paths.length) return
    console.log(`\n${title} (${paths.length})`)
    for (const p of paths) console.log(`  ${p}`)
  }
  list("copied (changed upstream)", r.copied)
  list("added (new in the kit)", r.added)
  list("adopted (the panel's file already is the kit's)", r.adopted)
  list("restored (were missing)", r.restored)
  list("merged cleanly (your edit + the kit's)", r.merged)
  list("CONFLICT: markers left, resolve by hand", r.conflicted)
  list(
    "kept local edits: upstream them (a pull request to the kit), then sync again",
    r.kept
  )
  if (r.sideFiles.length) {
    console.log(
      `\nCONFLICT: kept the panel's file, saved the kit's beside it (${r.sideFiles.length}); resolve, delete the .kit file, sync again`
    )
    for (const s of r.sideFiles) {
      const notes = [s.reason]
      if (s.reused) notes.push("already there, unchanged")
      if (s.taken) notes.push(`${s.taken.join(", ")} kept: it holds something else`)
      console.log(`  ${s.side}  (${notes.join("; ")})`)
    }
  }
  list("now scaffold (the panel's from here on, left as it is)", r.toScaffold)
  list("deleted (dropped from the kit, untouched here)", r.deleted)
  if (r.scaffold.length) {
    console.log(
      `\nscaffold changed upstream (${r.scaffold.length}): not touched; compare and copy what you want`
    )
    for (const s of r.scaffold)
      console.log(`  ${s.path}  (${s.change}, kit: ${s.from})`)
  }
  if (r.packages.length) {
    console.log(`\npackages differ from the kit's:`)
    for (const p of r.packages)
      console.log(
        `  ${p.name}: ${p.have ?? "absent"} → ${p.want ?? "removed"}`
      )
    const install = (kind) =>
      r.packages
        .filter((p) => p.kind === kind)
        .map((p) => `${p.name}@${p.want}`)
    const deps = install("dependencies")
    const dev = install("devDependencies")
    if (deps.length) console.log(`  npm i --save-exact ${deps.join(" ")}`)
    if (dev.length) console.log(`  npm i -D --save-exact ${dev.join(" ")}`)
    const gone = r.packages.filter((p) => p.kind === "remove").map((p) => p.name)
    if (gone.length) console.log(`  npm uninstall ${gone.join(" ")}`)
  }
  console.log(`\nwrote .kit/lock.json (kit ${r.to.version})`)
  if (r.changelog.length) {
    console.log(`\n── CHANGELOG ${r.from.version} → ${r.to.version} ──\n`)
    for (const e of r.changelog) console.log(`${e.text}\n`)
  }
  console.log(
    "Next: npm run typecheck && npm run lint && npm test && npm run build, then commit."
  )
  return r.conflicted.length || r.sideFiles.length ? 1 : 0
})
