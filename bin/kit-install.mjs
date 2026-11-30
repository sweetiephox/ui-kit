#!/usr/bin/env node
// Copy the kit (its HEAD commit) into a panel and write <panel>/.kit/lock.json.
// bin/new-panel does this (through bin/kit-new-panel.mjs, which can resume an
// interrupted run); run this by hand only to repeat that one step.
//
//   bin/kit-install.mjs <panel-dir> --name <name> --port <port> [--kit <kit-dir>]
import {
  KIT_DIR,
  KitError,
  install,
  isDirty,
  main,
  parseArgs,
} from "./kit-lib.mjs"

main((argv) => {
  const args = parseArgs(argv, { options: ["name", "port", "kit"] })
  const [panelDir] = args._
  if (!panelDir || !args.name || !args.port)
    throw new KitError("usage: kit-install <panel-dir> --name <name> --port <port>")
  const kitDir = args.kit ?? KIT_DIR
  if (isDirty(kitDir))
    process.stderr.write(
      "note: the kit has uncommitted changes; the panel gets its last commit, without them\n"
    )
  const { kit, lock, removed } = install({
    kitDir,
    panelDir,
    vars: { name: args.name, PORT: args.port },
  })
  const n = (cls) => Object.values(lock.files).filter((f) => f.class === cls).length
  console.log(
    `kit ${kit.version} (${kit.commit.slice(0, 7)}): ${n("kit")} kit files, ${n("scaffold")} scaffold files`
  )
  for (const path of removed) console.log(`removed ${path}`)
  console.log(`wrote .kit/lock.json (commit it with the panel)`)
})
