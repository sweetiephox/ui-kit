#!/usr/bin/env node
// Check that a kit release agrees with itself (docs/releasing.md).
//
//   bin/release-check.mjs [vX.Y.Z] [--remote <name>] [--branch <name>] [--kit <dir>]
//
// Without a tag (before tagging): HEAD's KIT_VERSION, package.json,
// package-lock.json and newest CHANGELOG entry agree, the manifest is valid,
// the work tree is clean, and the version's tag, if it exists, is on HEAD.
// With a tag (after tagging): the same checks on the tag's commit, plus the
// tag names that version and is on main. --remote also asks the remote for
// the tag and wants the same commit. Exits 1 on a problem, 2 on an error.
import { KIT_DIR, KitError, main, parseArgs, releaseCheck } from "./kit-lib.mjs"

main((argv) => {
  const args = parseArgs(argv, { options: ["remote", "branch", "kit"] })
  if (args._.length > 1)
    throw new KitError("usage: release-check [vX.Y.Z] [--remote <name>]")
  const r = releaseCheck({
    kitDir: args.kit ?? KIT_DIR,
    tag: args._[0],
    remote: args.remote,
    branch: args.branch,
  })
  console.log(
    `kit ${r.version ?? "?"} at ${r.commit.slice(0, 7)}${r.tag ? ` (${r.tag})` : " (HEAD)"}`
  )
  for (const note of r.notes) console.log(`note: ${note}`)
  if (r.problems.length) {
    console.log(`\n${r.problems.length} problem(s):`)
    for (const p of r.problems) console.log(`  - ${p}`)
    return 1
  }
  console.log("release checks pass")
  return 0
})
