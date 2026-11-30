#!/usr/bin/env node
// How far a panel's copy of the kit is from the kit (docs/kit-sync.md).
//
//   bin/kit-diff.mjs <panel-dir> [--to <tag or commit>] [--json] [--all]
//
// Compares every kit file three ways: the hash in the panel's .kit/lock.json
// (what the kit gave), the panel's file now, and the kit at --to (default:
// this checkout's HEAD). Exits 1 when a file is local-edit, conflict,
// collision or missing (the panel drifted from what its lock says it was
// given; CI flags it), 2 on an error, else 0. A file the kit dropped
// (removed-in-kit) is not drift.
import {
  DRIFT,
  KIT_DIR,
  KitError,
  STATUSES,
  diff,
  main,
  parseArgs,
} from "./kit-lib.mjs"

const HELP = {
  conflict: "changed in the panel and in the kit: kit-sync merges them",
  collision:
    "the kit now owns a path where the panel has a different file: kit-sync keeps yours and saves the kit's as <path>.kit",
  "local-edit": "changed in the panel only: upstream it, or undo it",
  missing: "a kit file deleted from the panel: kit-sync restores it",
  "upstream-changed": "changed in the kit only: kit-sync copies it",
  "new-in-kit": "added to the kit: kit-sync adds it",
  "to-scaffold":
    "the kit made it a scaffold file: kit-sync leaves it as it is, the panel's from now on",
  "removed-in-kit": "dropped from the kit: kit-sync deletes an untouched copy",
  unchanged: "",
}

main((argv) => {
  const args = parseArgs(argv, {
    flags: ["json", "all"],
    options: ["to", "kit"],
  })
  const [panelDir] = args._
  if (!panelDir)
    throw new KitError("usage: kit-diff <panel-dir> [--to vX.Y.Z] [--json]")
  const d = diff({
    kitDir: args.kit ?? KIT_DIR,
    panelDir,
    ref: args.to ?? "HEAD",
  })
  if (args.json) {
    console.log(JSON.stringify(d, null, 2))
    return d.drift ? 1 : 0
  }
  const short = (c) => c.slice(0, 7)
  console.log(
    `panel: kit ${d.from.version} (${short(d.from.commit)})  →  kit ${d.to.version} (${short(d.to.commit)}, ${d.to.ref})`
  )
  if (!d.from.known)
    console.log(
      `warning: the kit has no commit ${short(d.from.commit)}; conflicts can't use a merge base`
    )
  for (const status of STATUSES) {
    const files = d.files.filter((f) => f.status === status)
    if (!files.length || (status === "unchanged" && !args.all)) continue
    console.log(
      `\n${status} (${files.length})${HELP[status] ? `: ${HELP[status]}` : ""}`
    )
    for (const f of files)
      console.log(`  ${f.path}${f.was ? `  (was ${f.was})` : ""}`)
  }
  if (d.scaffold.length) {
    console.log(
      `\nscaffold changed upstream (${d.scaffold.length}): the panel owns these; look and copy by hand`
    )
    for (const s of d.scaffold)
      console.log(`  ${s.path}  (${s.change}, kit: ${s.from})`)
  }
  const parts = STATUSES.filter((s) => d.summary[s]).map(
    (s) => `${d.summary[s]} ${s}`
  )
  console.log(`\n${parts.join(", ") || "no kit files"}`)
  if (d.drift)
    console.log(
      `drift: ${[...DRIFT]
        .filter((s) => d.summary[s])
        .map((s) => `${d.summary[s]} ${s}`)
        .join(", ")}. Kit files are changed upstream, not in a panel.`
    )
  return d.drift ? 1 : 0
})
