#!/usr/bin/env node
// The steps of bin/new-panel (docs/new-panel.md), resumable:
//
//   bin/kit-new-panel.mjs <panel-dir> --name <name> --port <port> [--example <name>]
//                         [--kit <kit-dir>] [--npm <npm>]
//
// 1. preflight, before anything is written: the kit's manifest at HEAD, the
//    example (known, none of its files in the panel) and every destination;
//    then the run record .kit/new-panel.json (commit, arguments, steps done);
// 2. install: the kit and scaffold files at that commit, and .kit/lock.json;
// 3. packages: bin/kit-packages.mjs (npm; idempotent);
// 4. example: the opt-in starter files, at the same commit;
// 5. the run record is removed.
//
// If a step fails (npm offline, say), the record stays: run the same command
// again and it resumes the unfinished steps against the same kit commit. A
// panel with a lock and no record is finished; kit-sync updates it.
import { spawnSync } from "node:child_process"
import { join } from "node:path"

import {
  KIT_DIR,
  KitError,
  LOCK,
  PENDING,
  beginNewPanel,
  finishNewPanel,
  install,
  installExample,
  isDirty,
  main,
  markNewPanelStep,
  parseArgs,
  readLock,
  readPanelFile,
} from "./kit-lib.mjs"

main((argv) => {
  const args = parseArgs(argv, {
    options: ["name", "port", "example", "kit", "npm"],
  })
  const [panelDir] = args._
  if (!panelDir || !args.name || !args.port)
    throw new KitError(
      "usage: kit-new-panel <panel-dir> --name <name> --port <port> [--example <name>]"
    )
  const kitDir = args.kit ?? KIT_DIR
  const run = beginNewPanel({
    kitDir,
    panelDir,
    name: args.name,
    port: args.port,
    example: args.example ?? null,
  })
  const short = run.commit.slice(0, 7)
  if (run.resumed)
    console.log(
      `resuming an unfinished run (kit ${run.version}, ${short}); done: ${run.done.join(", ") || "nothing"}`
    )
  else if (isDirty(kitDir))
    process.stderr.write(
      "note: the kit has uncommitted changes; the panel gets its last commit, without them\n"
    )
  const resumeHint = `Fix the cause and run the same new-panel command again: it resumes from ${PENDING}.`
  const step = (name, body) => {
    if (run.done.includes(name)) return
    try {
      body()
    } catch (err) {
      if (err instanceof KitError)
        throw new KitError(`${name}: ${err.message}\n${resumeHint}`)
      throw err
    }
    markNewPanelStep(panelDir, name)
  }

  step("install", () => {
    console.log("→ kit and scaffold files (kit.manifest.json)")
    // A run stopped right after the lock was written: that step is done.
    if (readPanelFile(panelDir, LOCK) !== null) {
      if (readLock(panelDir).commit !== run.commit)
        throw new KitError(
          `${LOCK} names another kit commit than this run (${short})`
        )
      return
    }
    const { kit, lock, removed } = install({
      kitDir,
      panelDir,
      ref: run.commit,
      vars: { name: run.name, PORT: run.port },
    })
    const n = (cls) =>
      Object.values(lock.files).filter((f) => f.class === cls).length
    console.log(
      `  kit ${kit.version} (${short}): ${n("kit")} kit files, ${n("scaffold")} scaffold files`
    )
    for (const path of removed) console.log(`  removed ${path}`)
  })

  step("packages", () => {
    console.log(
      "→ packages (exact versions, as the kit is tested with), scripts, .gitignore"
    )
    const r = spawnSync(
      process.execPath,
      [
        join(KIT_DIR, "bin", "kit-packages.mjs"),
        panelDir,
        "--kit",
        kitDir,
        ...(args.npm ? ["--npm", args.npm] : []),
      ],
      { stdio: "inherit" }
    )
    if (r.status !== 0)
      throw new KitError(`kit-packages failed (exit ${r.status ?? r.signal})`)
  })

  if (run.example)
    step("example", () => {
      console.log(
        `→ example: ${run.example} (the panel's own files, not in the lock)`
      )
      const { paths } = installExample({
        kitDir,
        panelDir,
        name: run.example,
        resume: run.resumed,
      })
      for (const path of paths) console.log(`  ${path}`)
    })

  finishNewPanel(panelDir)
  console.log(`\nDone: kit ${run.version} (${short}).`)
})
