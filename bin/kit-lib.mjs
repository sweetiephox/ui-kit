// The kit's update model, shared by bin/kit-install.mjs, bin/kit-diff.mjs and
// bin/kit-sync.mjs (docs/kit-sync.md). Node built-ins only, so a panel needs
// nothing installed to run it and vitest can import it (tests/kit-sync.test.ts).
//
// Every read of the kit goes through git at a commit (`git cat-file --batch`),
// never the working tree: the lock names a commit, and the hashes in it must be
// the hashes of that commit's files.
import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { randomBytes } from "node:crypto"
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, sep } from "node:path"
import { fileURLToPath } from "node:url"

export const MANIFEST = "kit.manifest.json"
export const VERSION_FILE = "KIT_VERSION"
export const CHANGELOG = "CHANGELOG.md"
export const LOCK = ".kit/lock.json"

/** The kit checkout these scripts live in. */
export const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..")

/** The statuses of a kit file, in the order kit-diff prints them. */
export const STATUSES = [
  "conflict",
  "collision",
  "local-edit",
  "missing",
  "upstream-changed",
  "new-in-kit",
  "to-scaffold",
  "removed-in-kit",
  "unchanged",
]

/** Statuses that make kit-diff exit non-zero: the panel drifted from the kit. */
export const DRIFT = new Set(["local-edit", "conflict", "collision"])

/** The suffix of the side file kit-sync writes the kit's version to. */
export const SIDE = ".kit"

export class KitError extends Error {}

// ── paths ────────────────────────────────────────────────────────────────

/**
 * Check a relative path taken from the manifest or the lock: a plain
 * `a/b/c` with no absolute start, `.`/`..` or empty segments, backslashes,
 * NUL or line breaks. Returns it, or throws a KitError naming it.
 */
export function checkRel(rel, what = "path") {
  const bad = (why) =>
    new KitError(`refusing ${what} ${JSON.stringify(rel)}: ${why}`)
  if (typeof rel !== "string" || rel === "") throw bad("empty or not a string")
  if (/[\0\r\n]/.test(rel)) throw bad("contains NUL or a line break")
  if (rel.includes("\\")) throw bad("contains a backslash")
  if (rel.startsWith("/") || /^[A-Za-z]:/.test(rel)) throw bad("is absolute")
  for (const seg of rel.split("/")) {
    if (seg === "") throw bad("has an empty segment")
    if (seg === "." || seg === "..") throw bad(`has a "${seg}" segment`)
    // A file under .git (a hook, the config) would run code in the panel's repo.
    if (seg.toLowerCase() === ".git") throw bad('has a ".git" segment')
  }
  return rel
}

/**
 * The absolute path of `rel` inside the panel, for reading, writing or
 * deleting. The path must be a valid relative path (checkRel), must resolve
 * inside realpath(panelDir), and no component below the panel dir that
 * exists may be a symlink (the last one included): nothing is ever read,
 * written or deleted through a link. Throws a KitError naming the path.
 */
export function safePath(panelDir, rel) {
  checkRel(rel)
  let root
  try {
    root = realpathSync(panelDir)
  } catch {
    throw new KitError(`the panel dir ${panelDir} does not exist`)
  }
  const full = join(root, rel)
  if (!full.startsWith(root + sep))
    throw new KitError(
      `refusing path ${JSON.stringify(rel)}: outside the panel`
    )
  const segs = rel.split("/")
  let at = root
  for (let i = 0; i < segs.length; i++) {
    at = join(at, segs[i])
    let st
    try {
      st = lstatSync(at)
    } catch (err) {
      if (err.code === "ENOENT") break // nothing below exists yet
      throw err
    }
    if (st.isSymbolicLink())
      throw new KitError(
        `refusing path ${JSON.stringify(rel)}: ${segs.slice(0, i + 1).join("/")} is a symlink`
      )
    if (i < segs.length - 1 && !st.isDirectory())
      throw new KitError(
        `refusing path ${JSON.stringify(rel)}: ${segs.slice(0, i + 1).join("/")} is not a directory`
      )
  }
  return full
}

// ── git ──────────────────────────────────────────────────────────────────

export function git(cwd, args, input) {
  return execFileSync("git", args, {
    cwd,
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim()
}

function gitOk(cwd, args) {
  return spawnSync("git", args, { cwd, stdio: "ignore" }).status === 0
}

/** The commit a ref names, or a KitError. */
export function resolveCommit(kitDir, ref) {
  // A ref starting with "-" would be read by git as an option.
  if (typeof ref !== "string" || ref === "" || ref.startsWith("-"))
    throw new KitError(`the kit has no commit or tag "${ref}"`)
  try {
    return git(kitDir, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])
  } catch {
    throw new KitError(`the kit has no commit or tag "${ref}"`)
  }
}

export function hasCommit(kitDir, commit) {
  return gitOk(kitDir, ["cat-file", "-e", `${commit}^{commit}`])
}

/** Uncommitted changes in a work tree (ignored files don't count). */
export function isDirty(dir) {
  return git(dir, ["status", "--porcelain"]) !== ""
}

export function inWorkTree(dir) {
  return (
    spawnSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: dir,
      encoding: "utf8",
    }).stdout?.trim() === "true"
  )
}

/**
 * Read many `<commit>:<path>` blobs in one `git cat-file --batch`. Returns a
 * Map path → Buffer; a path the commit doesn't have maps to null.
 */
export function readBlobs(kitDir, commit, paths) {
  const out = new Map()
  const unique = [...new Set(paths)]
  if (unique.length === 0) return out
  const buf = execFileSync("git", ["cat-file", "--batch"], {
    cwd: kitDir,
    input: unique.map((p) => `${commit}:${p}\n`).join(""),
    maxBuffer: 512 * 1024 * 1024,
  })
  let at = 0
  for (const path of unique) {
    const nl = buf.indexOf(10, at)
    const header = buf.subarray(at, nl).toString("utf8")
    at = nl + 1
    if (header.endsWith(" missing") || header.endsWith(" ambiguous")) {
      out.set(path, null)
      continue
    }
    const [, type, size] = header.split(" ")
    const n = Number(size)
    out.set(
      path,
      type === "blob" ? Buffer.from(buf.subarray(at, at + n)) : null
    )
    at += n + 1 // the content, then its trailing newline
  }
  return out
}

// ── the kit at a commit ──────────────────────────────────────────────────

// Text is hashed with LF line endings, so a CRLF checkout (core.autocrlf) isn't
// reported as a local edit of every file. Binary files (a NUL byte) as they are.
const asLf = (buf) =>
  buf.includes(0) || !buf.includes(13)
    ? buf
    : Buffer.from(buf.toString("latin1").replace(/\r\n/g, "\n"), "latin1")
export const sha256 = (buf) =>
  createHash("sha256").update(asLf(buf)).digest("hex")

/** Where a manifest entry's content comes from in the kit. */
export const sourceOf = (path, entry) => entry.from ?? path

/**
 * The kit at one commit: its manifest, version, changelog and a reader for
 * the files the manifest names.
 */
export function kitAt(kitDir, ref = "HEAD") {
  const commit = resolveCommit(kitDir, ref)
  const meta = readBlobs(kitDir, commit, [MANIFEST, VERSION_FILE, CHANGELOG])
  const manifestBuf = meta.get(MANIFEST)
  if (!manifestBuf)
    throw new KitError(`${commit.slice(0, 7)} has no ${MANIFEST}`)
  let manifest
  try {
    manifest = JSON.parse(manifestBuf.toString("utf8"))
  } catch (err) {
    throw new KitError(
      `${MANIFEST} at ${commit.slice(0, 7)} is not valid JSON: ${err.message}`
    )
  }
  validateManifest(manifest, commit.slice(0, 7))
  const version = meta.get(VERSION_FILE)?.toString("utf8").trim() ?? "0.0.0"
  const changelog = meta.get(CHANGELOG)?.toString("utf8") ?? ""
  const entries = Object.entries(manifest.files)
  const blobs = readBlobs(
    kitDir,
    commit,
    entries.map(([path, entry]) => sourceOf(path, entry))
  )
  const content = (path) => {
    const entry = manifest.files[path]
    return entry ? (blobs.get(sourceOf(path, entry)) ?? null) : null
  }
  const missing = entries
    .filter(([path]) => content(path) === null)
    .map(([path, entry]) => sourceOf(path, entry))
  if (missing.length)
    throw new KitError(
      `${MANIFEST} at ${commit.slice(0, 7)} names files the commit lacks: ${missing.join(", ")}`
    )
  return { ref, commit, version, manifest, changelog, content }
}

const PKG_NAME = /^(@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const PKG_VERSION = /^\d+\.\d+\.\d+$/

/**
 * Refuse a manifest that names a path outside the panel or the kit, an
 * unknown class, or a package spec that is not `name` + exact `X.Y.Z`.
 * Runs before anything is written.
 */
export function validateManifest(manifest, at = "") {
  const where = `${MANIFEST}${at ? ` at ${at}` : ""}`
  if (!manifest || typeof manifest.files !== "object" || !manifest.files)
    throw new KitError(`${where} has no "files" object`)
  for (const [path, entry] of Object.entries(manifest.files)) {
    checkRel(path, `${where} path`)
    if (!entry || (entry.class !== "kit" && entry.class !== "scaffold"))
      throw new KitError(
        `${where}: ${JSON.stringify(path)} has class ${JSON.stringify(entry?.class)}, not "kit" or "scaffold"`
      )
    if (entry.from !== undefined) checkRel(entry.from, `${where} "from"`)
  }
  if (manifest.remove !== undefined && !Array.isArray(manifest.remove))
    throw new KitError(`${where}: "remove" is not a list`)
  for (const path of manifest.remove ?? [])
    checkRel(path, `${where} "remove" path`)
  validateExamples(manifest, where)
  packageSpecs(manifest, where)
}

/**
 * `examples` (optional): opt-in starter code, `bin/new-panel --example
 * <name>`. Each example maps a panel path to its source in the kit:
 *
 *   "examples": { "list": { "lib/items-api.ts": { "from": "templates/examples/list/lib/items-api.ts" } } }
 */
function validateExamples(manifest, where) {
  const examples = manifest.examples
  if (examples === undefined) return
  if (!examples || typeof examples !== "object" || Array.isArray(examples))
    throw new KitError(`${where}: "examples" is not an object`)
  for (const [name, files] of Object.entries(examples)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
      throw new KitError(
        `${where}: invalid example name ${JSON.stringify(name)}`
      )
    if (!files || typeof files !== "object" || Array.isArray(files))
      throw new KitError(`${where}: example ${name} is not an object`)
    for (const [path, entry] of Object.entries(files)) {
      checkRel(path, `${where} example ${name} path`)
      if (!entry || typeof entry.from !== "string")
        throw new KitError(
          `${where}: example ${name}: ${JSON.stringify(path)} has no "from"`
        )
      checkRel(entry.from, `${where} example ${name} "from"`)
    }
  }
}

/**
 * The manifest's packages as `name@X.Y.Z` argv entries, per kind, after
 * checking every name and version. Throws a KitError on the first bad one.
 */
export function packageSpecs(manifest, where = MANIFEST) {
  const out = { dependencies: [], devDependencies: [] }
  for (const kind of Object.keys(out)) {
    const pkgs = manifest.packages?.[kind] ?? {}
    if (typeof pkgs !== "object" || Array.isArray(pkgs))
      throw new KitError(`${where}: packages.${kind} is not an object`)
    for (const [name, version] of Object.entries(pkgs)) {
      if (!PKG_NAME.test(name))
        throw new KitError(
          `${where}: invalid package name ${JSON.stringify(name)} in ${kind}`
        )
      if (typeof version !== "string" || !PKG_VERSION.test(version))
        throw new KitError(
          `${where}: ${name} in ${kind} has version ${JSON.stringify(version)}, not an exact X.Y.Z`
        )
      out[kind].push(`${name}@${version}`)
    }
  }
  return out
}

/**
 * The manifest's `packages.remove`: names a panel must not depend on (ones a
 * fresh `shadcn create` project or an older kit installed). Checked like
 * packageSpecs; throws a KitError on the first bad one.
 */
export function packageRemovals(manifest, where = MANIFEST) {
  const list = manifest.packages?.remove ?? []
  if (!Array.isArray(list))
    throw new KitError(`${where}: packages.remove is not a list`)
  for (const name of list)
    if (typeof name !== "string" || !PKG_NAME.test(name))
      throw new KitError(
        `${where}: invalid package name ${JSON.stringify(name)} in remove`
      )
  return list
}

export const kitFiles = (kit) =>
  Object.keys(kit.manifest.files)
    .filter((p) => kit.manifest.files[p].class === "kit")
    .sort()

export const scaffoldFiles = (kit) =>
  Object.keys(kit.manifest.files)
    .filter((p) => kit.manifest.files[p].class === "scaffold")
    .sort()

/** Fill a scaffold template's placeholders: <name>, <PORT>, <KIT_VERSION>. */
export function render(buf, vars) {
  let text = buf.toString("utf8")
  for (const [key, value] of Object.entries(vars))
    text = text.split(`<${key}>`).join(String(value))
  return Buffer.from(text, "utf8")
}

// ── the panel ────────────────────────────────────────────────────────────

function readPanel(panelDir, path) {
  const file = safePath(panelDir, path)
  let st
  try {
    st = lstatSync(file)
  } catch (err) {
    if (err.code === "ENOENT") return null
    throw err
  }
  if (!st.isFile())
    throw new KitError(
      `refusing path ${JSON.stringify(path)}: not a regular file`
    )
  return readFileSync(file)
}

/** Create the parent dirs of `path` one by one, never through a symlink. */
function mkParents(panelDir, path) {
  const segs = path.split("/").slice(0, -1)
  for (let i = 1; i <= segs.length; i++) {
    const dir = safePath(panelDir, segs.slice(0, i).join("/"))
    if (!existsSync(dir)) mkdirSync(dir)
  }
}

/**
 * Write `buf` to a temp file next to `path` (created exclusively, so not
 * through a link) and return the temp file's name; `commitStaged` renames it.
 */
function stage(panelDir, path, buf) {
  mkParents(panelDir, path)
  const file = safePath(panelDir, path)
  const tmp = join(
    dirname(file),
    `.${basename(file)}.kit-tmp-${process.pid}-${randomBytes(4).toString("hex")}`
  )
  writeFileSync(tmp, buf, { flag: "wx" })
  try {
    const st = lstatSync(file)
    if (st.isFile()) chmodSync(tmp, st.mode & 0o7777)
  } catch {
    // a new file keeps the default mode
  }
  return { path, file, tmp }
}

function commitStaged({ path, file, tmp }, panelDir) {
  // Check again just before the rename: nothing turned into a link since.
  if (safePath(panelDir, path) !== file)
    throw new KitError(`${path} moved while writing`)
  renameSync(tmp, file)
}

function writePanel(panelDir, path, buf) {
  commitStaged(stage(panelDir, path, buf), panelDir)
}

/** Read a panel file (null if absent) through safePath. */
export const readPanelFile = readPanel

/** Write a panel file through safePath, via a temp file and a rename. */
export const writePanelFile = writePanel

function unlinkPanel(panelDir, path) {
  const file = safePath(panelDir, path)
  if (existsSync(file)) unlinkSync(file)
}

/**
 * Apply a plan of writes and deletes. Every write is staged to a temp file
 * first; if any staging fails, the temp files are removed and nothing in the
 * panel has changed. Then the renames, the deletes, and the lock last.
 */
function applyPlan(panelDir, { writes, deletes, lock }) {
  for (const w of writes) safePath(panelDir, w.path)
  for (const d of deletes) safePath(panelDir, d)
  const staged = []
  try {
    for (const w of writes) staged.push(stage(panelDir, w.path, w.buf))
    if (lock) staged.push(stage(panelDir, LOCK, lockText(lock)))
  } catch (err) {
    for (const s of staged) rmSync(s.tmp, { force: true })
    throw err
  }
  const lockStaged = lock ? staged.pop() : null
  for (const s of staged) commitStaged(s, panelDir)
  for (const d of deletes) unlinkPanel(panelDir, d)
  if (lockStaged) commitStaged(lockStaged, panelDir)
}

const HEX = /^[0-9a-f]+$/

export function readLock(panelDir) {
  const file = safePath(panelDir, LOCK)
  if (!existsSync(file))
    throw new KitError(
      `${panelDir} has no ${LOCK}: it was not made with bin/new-panel`
    )
  let lock
  try {
    lock = JSON.parse(readFileSync(file, "utf8"))
  } catch (err) {
    throw new KitError(`${LOCK} is not valid JSON: ${err.message}`)
  }
  if (
    !lock ||
    typeof lock.files !== "object" ||
    !lock.files ||
    typeof lock.commit !== "string" ||
    !HEX.test(lock.commit) ||
    typeof lock.version !== "string"
  )
    throw new KitError(
      `${LOCK} is malformed: it needs version, commit and files`
    )
  for (const [path, entry] of Object.entries(lock.files)) {
    checkRel(path, `${LOCK} path`)
    if (
      !entry ||
      (entry.class !== "kit" && entry.class !== "scaffold") ||
      typeof entry.sha256 !== "string" ||
      !HEX.test(entry.sha256)
    )
      throw new KitError(
        `${LOCK}: the entry for ${JSON.stringify(path)} is malformed`
      )
  }
  return lock
}

function lockText(lock) {
  const files = Object.fromEntries(
    Object.keys(lock.files)
      .sort()
      .map((p) => [p, lock.files[p]])
  )
  return JSON.stringify({ ...lock, files }, null, 2) + "\n"
}

export function writeLock(panelDir, lock) {
  writePanel(panelDir, LOCK, lockText(lock))
}

// ── install (bin/new-panel) ──────────────────────────────────────────────

/** True when the panel has a regular file at `path`; a KitError for a dir. */
function hasFile(panelDir, path) {
  return readPanel(panelDir, path) !== null
}

/**
 * Copy the kit at `ref` into a panel and write its lock. Kit files are
 * copied as they are; scaffold files are rendered from their templates and
 * written only where the panel has none yet, unless `overwriteScaffold`
 * (new-panel's first run over a fresh `shadcn create` project, whose own
 * layout, globals and agent files the kit replaces). Every path is checked
 * (safePath) before the first write.
 */
export function install({
  kitDir = KIT_DIR,
  panelDir,
  ref = "HEAD",
  vars = {},
  overwriteScaffold = true,
}) {
  if (existsSync(safePath(panelDir, LOCK)))
    throw new KitError(
      `${panelDir} already has ${LOCK}. Update it with bin/kit-sync instead.`
    )
  const kit = kitAt(kitDir, ref)
  const all = { ...vars, KIT_VERSION: kit.version }
  const files = {}
  const writes = []
  for (const path of kitFiles(kit)) {
    const buf = kit.content(path)
    writes.push({ path, buf })
    files[path] = { class: "kit", sha256: sha256(buf) }
  }
  const skipped = []
  for (const path of scaffoldFiles(kit)) {
    const entry = kit.manifest.files[path]
    const src = kit.content(path)
    const buf = entry.template ? render(src, all) : src
    if (!overwriteScaffold && hasFile(panelDir, path)) {
      skipped.push(path)
      continue
    }
    writes.push({ path, buf })
    files[path] = {
      class: "scaffold",
      from: sourceOf(path, entry),
      sha256: sha256(buf),
    }
  }
  const removed = (kit.manifest.remove ?? []).filter((path) =>
    hasFile(panelDir, path)
  )
  const lock = {
    kit: kit.manifest.kit,
    version: kit.version,
    commit: kit.commit,
    files,
  }
  applyPlan(panelDir, { writes, deletes: removed, lock })
  return { kit, lock, skipped, removed }
}

// ── examples (bin/new-panel --example) ───────────────────────────────────

/**
 * Copy an opt-in example (manifest `examples`) into a panel, from the kit
 * commit the panel's lock names (HEAD when it has no lock). The files are
 * the panel's own from the start: they are not in the lock, so kit-diff and
 * kit-sync never look at them. Refuses, writing nothing, when any of them
 * already exists in the panel.
 */
export function installExample({ kitDir = KIT_DIR, panelDir, name }) {
  const lockPath = safePath(panelDir, LOCK)
  const ref = existsSync(lockPath) ? readLock(panelDir).commit : "HEAD"
  const kit = kitAt(kitDir, ref)
  const examples = kit.manifest.examples ?? {}
  const files = Object.hasOwn(examples, name) ? examples[name] : null
  if (!files)
    throw new KitError(
      `the kit has no example ${JSON.stringify(name)}${
        Object.keys(examples).length
          ? `; it has: ${Object.keys(examples).join(", ")}`
          : ""
      }`
    )
  const paths = Object.keys(files).sort()
  const taken = paths.filter((path) => hasFile(panelDir, path))
  if (taken.length)
    throw new KitError(
      `example ${name} not copied: the panel already has ${taken.join(", ")}`
    )
  const blobs = readBlobs(
    kitDir,
    kit.commit,
    paths.map((path) => files[path].from)
  )
  const writes = paths.map((path) => {
    const buf = blobs.get(files[path].from)
    if (!buf)
      throw new KitError(
        `example ${name}: ${files[path].from} is missing at ${kit.commit.slice(0, 7)}`
      )
    return { path, buf }
  })
  applyPlan(panelDir, { writes, deletes: [], lock: null })
  return { kit, paths }
}

// ── diff ─────────────────────────────────────────────────────────────────

/** The status of one kit file from three hashes (null = absent). */
export function statusOf({ lock, panel, kit }) {
  if (kit === null) return "removed-in-kit"
  if (lock === null) {
    if (panel === null) return "new-in-kit"
    // The kit now owns a path where the panel already has a file.
    return panel === kit ? "unchanged" : "collision"
  }
  if (panel === null) return "missing"
  if (panel === kit) return "unchanged"
  if (panel === lock) return "upstream-changed"
  if (kit === lock) return "local-edit"
  return "conflict"
}

/**
 * Compare a panel with the kit at `ref`: one status per kit file (and per
 * file the lock has as kit that the kit now calls scaffold: `to-scaffold`),
 * plus the scaffold files whose template changed since the lock's commit.
 * A file the lock has as scaffold that the kit now calls kit carries
 * `was: "scaffold"`, and is new-in-kit, unchanged or collision.
 */
export function diff({ kitDir = KIT_DIR, panelDir, ref = "HEAD" }) {
  const lock = readLock(panelDir)
  const kit = kitAt(kitDir, ref)
  const locked = Object.keys(lock.files).filter(
    (p) => lock.files[p].class === "kit"
  )
  const paths = [...new Set([...locked, ...kitFiles(kit)])].sort()
  const files = paths.map((path) => {
    const cls = kit.manifest.files[path]?.class ?? null
    const was = lock.files[path]?.class ?? null
    const kitBuf = cls === "kit" ? kit.content(path) : null
    const panelBuf = readPanel(panelDir, path)
    const hashes = {
      lock: was === "kit" ? lock.files[path].sha256 : null,
      panel: panelBuf ? sha256(panelBuf) : null,
      kit: kitBuf ? sha256(kitBuf) : null,
    }
    const status = cls === "scaffold" ? "to-scaffold" : statusOf(hashes)
    return {
      path,
      status,
      ...hashes,
      ...(was === "scaffold" && cls === "kit" ? { was } : {}),
    }
  })
  const baseKnown = hasCommit(kitDir, lock.commit)
  const scaffold = scaffoldChanges({ kitDir, lock, kit, baseKnown })
  const summary = Object.fromEntries(
    STATUSES.map((s) => [s, files.filter((f) => f.status === s).length])
  )
  return {
    kit: kit.manifest.kit,
    from: { version: lock.version, commit: lock.commit, known: baseKnown },
    to: { ref, version: kit.version, commit: kit.commit },
    files,
    scaffold,
    summary,
    drift: files.some((f) => DRIFT.has(f.status)),
  }
}

/** Scaffold files whose kit template changed between the lock and `kit`. */
function scaffoldChanges({ kitDir, lock, kit, baseKnown }) {
  const paths = scaffoldFiles(kit)
  const sources = paths.map((p) => sourceOf(p, kit.manifest.files[p]))
  const before = baseKnown ? readBlobs(kitDir, lock.commit, sources) : new Map()
  return paths.flatMap((path, i) => {
    const now = kit.content(path)
    const then = before.get(sources[i]) ?? null
    if (!(path in lock.files))
      return [{ path, from: sources[i], change: "new" }]
    if (lock.files[path].class === "kit")
      return [{ path, from: sources[i], change: "was-kit" }]
    if (then === null || !then.equals(now))
      return [
        {
          path,
          from: sources[i],
          change: then === null ? "unknown" : "changed",
        },
      ]
    return []
  })
}

// ── sync ─────────────────────────────────────────────────────────────────

/** 1.10.0 > 1.9.3. Pre-release tags are not used. */
export function compareVersions(a, b) {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < 3; i++)
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  return 0
}

/**
 * The CHANGELOG entries after `from` up to and including `to`, newest first,
 * each as its full text. Entries are `## X.Y.Z — YYYY-MM-DD` headings.
 */
export function changelogBetween(text, from, to) {
  const lines = text.split("\n")
  const entries = []
  let current = null
  for (const line of lines) {
    const m = /^## (\d+\.\d+\.\d+)\b/.exec(line)
    if (m) {
      current = { version: m[1], lines: [line] }
      entries.push(current)
    } else if (/^# /.test(line)) {
      current = null
    } else if (current) current.lines.push(line)
  }
  return entries
    .filter(
      (e) =>
        compareVersions(e.version, from) > 0 &&
        compareVersions(e.version, to) <= 0
    )
    .map((e) => ({ version: e.version, text: e.lines.join("\n").trimEnd() }))
}

/**
 * Packages whose version in the panel's package.json differs from the kit's,
 * and packages the kit removes that the panel still has (`kind: "remove"`).
 */
export function packageChanges(panelDir, manifest) {
  const buf = readPanel(panelDir, "package.json")
  let pkg = {}
  try {
    pkg = buf ? JSON.parse(buf.toString("utf8")) : {}
  } catch (err) {
    throw new KitError(`package.json is not valid JSON: ${err.message}`)
  }
  const out = []
  for (const kind of ["dependencies", "devDependencies"]) {
    for (const [name, version] of Object.entries(
      manifest.packages?.[kind] ?? {}
    )) {
      const have =
        pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? null
      if (have !== version) out.push({ kind, name, want: version, have })
    }
  }
  for (const name of packageRemovals(manifest)) {
    const have =
      pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? null
    if (have !== null) out.push({ kind: "remove", name, want: null, have })
  }
  return out
}

/** `git merge-file`: ours ← merge(base → theirs). Returns { text, conflicts }. */
export function mergeFile({ ours, base, theirs, labels }) {
  const dir = mkdtempSync(join(tmpdir(), "kit-merge-"))
  try {
    const [o, b, t] = ["ours", "base", "theirs"].map((n) => join(dir, n))
    writeFileSync(o, ours)
    writeFileSync(b, base)
    writeFileSync(t, theirs)
    const r = spawnSync(
      "git",
      [
        "merge-file",
        "-L",
        labels[0],
        "-L",
        labels[1],
        "-L",
        labels[2],
        o,
        b,
        t,
      ],
      { encoding: "utf8" }
    )
    // Exit status: the number of conflicts (0 = clean); negative on error.
    if (r.status === null || r.status < 0 || r.status > 127)
      throw new KitError(`git merge-file failed: ${r.stderr}`)
    return { text: readFileSync(o), conflicts: r.status }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const isBinary = (buf) => buf !== null && buf.includes(0)

/** `--to` must name a release tag `vX.Y.Z` that exists in the kit. */
function releaseRef(kitDir, to) {
  if (typeof to !== "string" || !/^v\d+\.\d+\.\d+$/.test(to))
    throw new KitError(
      `--to must be a release tag vX.Y.Z, not ${JSON.stringify(to)}`
    )
  if (!gitOk(kitDir, ["rev-parse", "--verify", "--quiet", `refs/tags/${to}`]))
    throw new KitError(`the kit has no tag ${to}`)
  return `refs/tags/${to}`
}

/**
 * Update a panel to the kit at `to` (a tag such as v1.2.0; default HEAD, which
 * must be clean). Never changes the content of a scaffold file. Every
 * resulting file (copies, merges, side files, deletes) is computed first;
 * only when all of them are known and every path is safe is anything
 * written, and the lock is written last.
 *
 * @param {{ kitDir?: string, panelDir: string, to?: string, allowDirty?: boolean, allowDowngrade?: boolean }} options
 */
export function sync({
  kitDir = KIT_DIR,
  panelDir,
  to,
  allowDirty = false,
  allowDowngrade = false,
}) {
  const ref = to === undefined ? "HEAD" : releaseRef(kitDir, to)
  if (to === undefined && isDirty(kitDir))
    throw new KitError(
      "the kit checkout has uncommitted changes. Commit them, or sync to a tag with --to vX.Y.Z."
    )
  const lock = readLock(panelDir)
  if (!allowDirty) {
    if (!inWorkTree(panelDir))
      throw new KitError(
        "the panel is not a git work tree, so the sync could not be reviewed or undone. Commit it to git first (or pass --allow-dirty)."
      )
    if (isDirty(panelDir))
      throw new KitError(
        "the panel has uncommitted changes. Commit or stash them first, so the sync is one reviewable diff (or pass --allow-dirty)."
      )
  }
  const d = diff({ kitDir, panelDir, ref })
  const kit = kitAt(kitDir, ref)
  if (to !== undefined && kit.version !== to.slice(1))
    throw new KitError(
      `tag ${to} has ${VERSION_FILE} ${kit.version}: the tag and the version disagree`
    )
  const downgrade = compareVersions(kit.version, lock.version) < 0
  if (downgrade && !allowDowngrade)
    throw new KitError(
      `kit ${kit.version} is older than the panel's ${lock.version}. Pass --allow-downgrade to go back.`
    )
  const report = {
    from: d.from,
    to: d.to,
    copied: [],
    added: [],
    adopted: [],
    restored: [],
    merged: [],
    conflicted: [],
    collided: [],
    sideFiles: [],
    kept: [],
    toScaffold: [],
    deleted: [],
    scaffold: d.scaffold,
    packages: [],
    changelog: [],
    downgrade,
  }
  const writes = []
  const deletes = []
  const side = (path, buf, reason) => {
    writes.push({ path: path + SIDE, buf })
    report.sideFiles.push({ path, side: path + SIDE, reason })
  }
  // Merge bases: each conflicting file as the lock's commit had it.
  const conflicts = d.files
    .filter((f) => f.status === "conflict")
    .map((f) => f.path)
  const conflictBases =
    d.from.known && conflicts.length
      ? readBlobs(kitDir, lock.commit, conflicts)
      : new Map()
  const files = {}
  for (const f of d.files) {
    const entry = kit.manifest.files[f.path]
    const theirs = entry?.class === "kit" ? kit.content(f.path) : null
    switch (f.status) {
      case "unchanged":
        // Lock had no kit entry (new in the kit, or scaffold before) and the
        // panel's file is already the kit's: adopt it.
        if (f.lock === null) report.adopted.push(f.path)
        break
      case "upstream-changed":
        writes.push({ path: f.path, buf: theirs })
        report.copied.push(f.path)
        break
      case "new-in-kit":
        writes.push({ path: f.path, buf: theirs })
        report.added.push(f.path)
        break
      case "missing":
        writes.push({ path: f.path, buf: theirs })
        report.restored.push(f.path)
        break
      case "local-edit":
        report.kept.push(f.path)
        break
      case "collision":
        // The kit now owns a path where the panel has a different file of its
        // own (new in the kit, or a scaffold file that became a kit file).
        // Keep the panel's file, put the kit's beside it, and record nothing:
        // it stays a collision until the panel's file is the kit's.
        side(
          f.path,
          theirs,
          f.was === "scaffold" ? "was-scaffold" : "collision"
        )
        report.collided.push(f.path)
        continue
      case "conflict": {
        // The base is the file the panel was given (the lock's commit). If
        // that commit is gone from the kit, there is no base: an empty one
        // makes the whole file one conflict for the author to resolve.
        const ours = readPanel(panelDir, f.path)
        const base = conflictBases.get(f.path) ?? Buffer.alloc(0)
        if ([ours, base, theirs].some(isBinary)) {
          side(f.path, theirs, "binary")
          break
        }
        let merged
        try {
          merged = mergeFile({
            ours,
            base,
            theirs,
            labels: ["panel", `kit ${d.from.version}`, `kit ${kit.version}`],
          })
        } catch (err) {
          if (!(err instanceof KitError)) throw err
          side(f.path, theirs, "merge-failed")
          break
        }
        writes.push({ path: f.path, buf: merged.text })
        ;(merged.conflicts ? report.conflicted : report.merged).push(f.path)
        break
      }
      case "to-scaffold":
        // The kit hands the file to the panel: keep it as it is, and move the
        // lock entry to scaffold.
        files[f.path] = {
          class: "scaffold",
          from: sourceOf(f.path, entry),
          sha256: f.lock ?? f.panel ?? sha256(Buffer.alloc(0)),
        }
        report.toScaffold.push(f.path)
        continue
      case "removed-in-kit":
        if (f.panel === f.lock) {
          deletes.push(f.path)
          report.deleted.push(f.path)
        } else if (f.panel !== null) report.kept.push(f.path)
        continue // not in the new lock: the panel owns it now, or it is gone
    }
    // The lock records what the kit gave, not the panel's copy: a kept local
    // edit or a merge still differs from it, so kit-diff keeps showing it.
    files[f.path] = { class: "kit", sha256: f.kit }
  }
  // Scaffold entries carry over, but never over an entry set above.
  for (const [path, e] of Object.entries(lock.files))
    if (e.class === "scaffold" && !(path in files)) files[path] = e
  applyPlan(panelDir, {
    writes,
    deletes,
    lock: {
      kit: kit.manifest.kit,
      version: kit.version,
      commit: kit.commit,
      files,
    },
  })
  report.packages = packageChanges(panelDir, kit.manifest)
  report.changelog = changelogBetween(
    kit.changelog,
    d.from.version,
    kit.version
  )
  return report
}

// ── CLI helpers ──────────────────────────────────────────────────────────

/** Parse `<panel-dir> [--flag] [--key value]` with a fixed set of options. */
export function parseArgs(argv, { flags = [], options = [] }) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith("--")) {
      out._.push(a)
      continue
    }
    const [key, inline] = a.slice(2).split("=", 2)
    if (flags.includes(key)) out[key] = true
    else if (options.includes(key)) {
      const value = inline ?? argv[++i]
      if (value === undefined) throw new KitError(`--${key} needs a value`)
      out[key] = value
    } else throw new KitError(`unknown option --${key}`)
  }
  return out
}

/** Run a CLI body: KitErrors print as one line and exit 2. */
export function main(body) {
  try {
    process.exitCode = body(process.argv.slice(2)) ?? 0
  } catch (err) {
    if (!(err instanceof KitError)) throw err
    process.stderr.write(`${err.message}\n`)
    process.exitCode = 2
  }
}
