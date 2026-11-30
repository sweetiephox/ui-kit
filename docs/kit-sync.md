# Keeping panels in sync with the kit

Panels are copies of the kit, not dependents of it: nothing is installed from a registry, and
a panel builds on its own. What keeps the copies honest is a version, a lock file in every
panel and two scripts that compare the three sides of each file.

## File classes

`kit.manifest.json` lists every file a panel gets, each with a class:

| Class      | Who owns it                     | What the scripts do                                                                                                                                      |
| ---------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit`      | the kit                         | `new-panel` copies it; `kit-diff` checks it; `kit-sync` updates it                                                                                       |
| `scaffold` | the panel, after the first copy | `new-panel` writes it once (from a template, `<name>`/`<PORT>`/`<KIT_VERSION>` filled); `kit-sync` never touches it, only says when its template changed |

**kit:** `components/kit/*`, `components/ui/*`, `components/theme-provider.tsx`, `hooks/*`,
the kit's `lib/*.ts`, `app/globals.css`, `app/kit.css`, `app/api/[...path]/route.ts`,
`app/healthz/route.ts`, `next.config.ts`, `eslint.config.mjs`, `tests/setup.ts`,
`tests/design-rules.test.tsx`, `tests/row-link.test.tsx`.

**scaffold:** `kit.config.ts`, `app/layout.tsx`, `app/panel.css`, `app/(panel)/*`,
`vitest.config.ts`, `Dockerfile`, `compose.yml`, `.github/workflows/kit-diff.yml`, `AGENTS.md`,
`CLAUDE.md`, `GEMINI.md`, `DESIGN.md` (sources under `templates/`).

The manifest also lists the npm **packages** kit files need, at the kit's exact versions;
`new-panel` installs them, and `kit-sync` prints the `npm i` line for any that changed.
`packages.remove` names packages a panel must not have (the `shadcn` CLI a fresh project
depends on, packages an older kit installed): `new-panel` uninstalls them, and `kit-sync`
prints the `npm uninstall` line for any the panel still has.

## Versions and releases

- `KIT_VERSION` holds the version (`1.0.0`); `package.json` `version` is the same.
- **major**: a breaking change to the API of a kit file: a prop removed or renamed, a
  behaviour a panel must react to, a kit file removed. **minor**: new components, props,
  hooks, tokens or files. **patch**: fixes a panel needs nothing for.
- Every version has a `CHANGELOG.md` entry, `## X.Y.Z — YYYY-MM-DD`, newest first. A major
  entry has a `### Migration` section: what each panel must change, file by file.
- A release is the commit that bumps the version and adds the entry, tagged `vX.Y.Z` on
  `main`. Panels sync to tags, and a panel's drift check clones the tag its lock names, so
  the tag must be pushed. `bin/release-check.mjs` checks that tag, `KIT_VERSION`,
  `package.json`, `package-lock.json` and `CHANGELOG.md` agree, before and after tagging
  ([releasing.md](releasing.md)).

## The lock

`new-panel` writes `<panel>/.kit/lock.json`, and the panel commits it:

```json
{
  "kit": "ui-kit",
  "version": "1.0.0",
  "commit": "<the kit commit the files came from>",
  "files": {
    "components/kit/app-shell.tsx": { "class": "kit", "sha256": "…" },
    "kit.config.ts": {
      "class": "scaffold",
      "from": "templates/kit.config.ts",
      "sha256": "…"
    }
  }
}
```

For a kit file the hash is the kit's file at `commit`, which is also what the panel got. The
kit is always read through git at a commit (`git cat-file`), never from the working tree, so
the hashes always belong to the commit the lock names.

## kit-diff

```bash
$KIT/bin/kit-diff.mjs <panel-dir> [--to vX.Y.Z] [--json] [--all]
```

Compares each kit file three ways (the lock's hash, the panel's file, the kit at `--to`,
default the checkout's HEAD):

| Status             | Lock vs panel | Lock vs kit | Meaning                                                                                 |
| ------------------ | ------------- | ----------- | --------------------------------------------------------------------------------------- |
| `unchanged`        | same          | same        | (also: panel and kit made the same change)                                              |
| `upstream-changed` | same          | differs     | the kit moved on; `kit-sync` copies it                                                  |
| `local-edit`       | differs       | same        | the panel edited a kit file; upstream it or undo it                                     |
| `conflict`         | differs       | differs     | both changed; `kit-sync` merges three ways                                              |
| `missing`          | file gone     |             | deleted from the panel; `kit-sync` restores it                                          |
| `new-in-kit`       | not in lock   |             | the kit added a file, the panel has none there; `kit-sync` adds it                      |
| `collision`        | not in lock   |             | the kit now owns a path where the panel has a **different** file of its own (see below) |
| `to-scaffold`      |               | scaffold    | the kit turned a kit file into a scaffold file; `kit-sync` leaves it, the panel owns it |
| `removed-in-kit`   |               | not in kit  | the kit dropped it; `kit-sync` deletes an untouched copy                                |

"Not in lock" means the lock has no **kit** entry: the path is new in the kit, or it was a
scaffold file the kit has made a kit file (the JSON then carries `"was": "scaffold"`). If the
panel's file there is already the kit's, the status is `unchanged` and `kit-sync` adopts it.

It also lists **scaffold files whose template changed** since the lock's commit, without a
status: the panel owns them, so they are information, not drift.

Exit status: **1** when any file is `local-edit`, `conflict`, `collision` or `missing` (the
panel drifted from what its lock says it was given; CI fails on it, so deleting a kit file
can't pass the drift check), **2** on an error (no lock, unknown tag), else 0. A file the kit
dropped (`removed-in-kit`) is not drift. `--json` prints the whole result
(every file with its three hashes, the summary, the scaffold list). Unchanged files are only
listed with `--all`.

## kit-sync

```bash
$KIT/bin/kit-sync.mjs <panel-dir> [--to vX.Y.Z] [--allow-dirty] [--allow-downgrade]
```

Updates the panel to the kit at `--to`. `--to` must be a release tag `vX.Y.Z` that exists in
the kit, and the `KIT_VERSION` at that tag must be `X.Y.Z`; anything else (a branch, a
commit, a tag whose version disagrees) is refused. Without `--to` it uses the checkout's HEAD,
which must be clean. The panel must be a git work tree with no uncommitted changes, so the
sync is one reviewable diff that `git` can undo; `--allow-dirty` overrides both (a panel
that is not in git at all needs it). Going to an older version than the lock's is refused
unless `--allow-downgrade`.

| Status             | What kit-sync does                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `upstream-changed` | copies the kit's file                                                                                                                                                                                                                                                                                                                                                                                                         |
| `new-in-kit`       | adds it                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `unchanged`        | nothing; if the lock had no kit entry (a new kit file, or a former scaffold file, that the panel already has byte for byte) it is **adopted**: the lock gets its kit entry                                                                                                                                                                                                                                                    |
| `missing`          | restores it                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `conflict`         | `git merge-file`: base = the file at the lock's commit (`git show <commit>:<path>` in the kit), ours = the panel's, theirs = the new kit's. A clean merge is written; otherwise the file is written with conflict markers (`<<<<<<< panel` … `>>>>>>> kit X.Y.Z`) for the author. A **binary** file (a NUL byte on any side) or a failed merge is not merged: the panel's file is kept and the kit's is saved as `<path>.kit` |
| `collision`        | keeps the panel's file, saves the kit's as `<path>.kit`, reports a conflict, and records **nothing** in the lock: it stays a `collision` on every run until the panel's file is the kit's                                                                                                                                                                                                                                     |
| `local-edit`       | keeps it, and warns that it should go upstream                                                                                                                                                                                                                                                                                                                                                                                |
| `to-scaffold`      | keeps the panel's file exactly as it is (edited or not) and moves its lock entry to `scaffold` (with the kit's new `from`); listed as "now scaffold"                                                                                                                                                                                                                                                                          |
| `removed-in-kit`   | deletes the panel's copy if it is untouched; keeps an edited one (it is the panel's now)                                                                                                                                                                                                                                                                                                                                      |
| scaffold files     | never changed; the ones whose template changed are listed to look at (`was-kit` for a former kit file)                                                                                                                                                                                                                                                                                                                        |

**`<path>.kit` side files.** Where `kit-sync` can't put the kit's file in place without
destroying the panel's, it writes the kit's version next to it and exits 1. It never
overwrites a panel file to do so: if `<path>.kit` already exists with other content (the
panel's own file, or someone half-way through resolving an earlier conflict), or the name is
one the same sync writes, deletes or the kit owns, it uses `<path>.2.kit`, then `<path>.3.kit`,
…, and reports the names it skipped; an existing side file that already holds exactly the
kit's version is reused as it is. To resolve: compare
the two, and either take the kit's (`mv <path>.kit <path>`) or bring the panel's file to it;
then delete the `.kit` file, commit, and sync again. The side file is untracked, so the next
sync refuses the dirty panel until it is dealt with. A `collision` resolves only when the
panel's file equals the kit's (it is then adopted); to keep a panel change to such a file,
take the kit's first, sync, then make the change as an ordinary `local-edit`. This is
deliberately stricter than recording the lock and three-way merging next time: a file the
panel owned is never merged into automatically. For a binary conflict the lock records the
kit's hash as for any conflict, so once resolved the file reads `unchanged` or `local-edit`.

**All or nothing.** `kit-sync` first computes every resulting file in memory (copies, merges,
side-file names, deletes), reads `package.json` and the changelog, and checks every
destination: a safe path (below) where nothing but a regular file, or nothing, exists (a
directory at `lib/utils.ts` or at `.kit/lock.json` stops it), and no path written twice.
Only if that all succeeds does it write: each file to a temp file in the same directory,
then the renames, then the deletes, and the lock last (also temp + rename). If anything
fails before the renames, no panel file and not the lock has changed, and the temp files
and any directories made for them are removed. If a rename or delete fails part-way, the
ones already done are rolled back (earlier contents restored, new files removed) before the
error is reported. `new-panel`'s install step works the same way.

**Paths are checked.** Every path from the manifest (file keys, `from`, `remove`) and from
the lock must be a plain relative path: no leading `/`, no `.` or `..` segment, no empty
segment, no backslash, NUL or line break; it must resolve inside the panel's real path, and
no existing component below the panel dir may be a symlink. The scripts never read, write or
delete through a link. A bad path stops `kit-install`, `kit-diff` and `kit-sync` with an
error naming it (exit 2) before anything is written; so does a manifest with an invalid
package spec, and a lock that is not valid JSON or is malformed.

Then it rewrites the lock (the new version and commit, and for every kit file the **kit's**
hash at that commit), prints the packages whose version differs from the manifest with the
`npm i --save-exact …` line to run (and `npm uninstall …` for packages the kit removes), and prints the `CHANGELOG.md` entries between the old
version and the new one. It exits 1 if conflict markers or `.kit` side files were left, 2 on
an error (nothing written).

**Why the lock records the kit's hash, not the panel's:** after a merge or a kept local edit
the panel's file still differs from the kit. With the kit's hash in the lock, `kit-diff`
keeps reporting it as `local-edit`, and the next sync uses the right merge base. With the
panel's hash, the edit would silently become "unchanged". For every clean file the two hashes
are the same.

After a sync: resolve any markers and `.kit` side files, run `npm i` if it printed one, read the Migration section
of any major entry, then `npm run typecheck && npm run lint && npm test && npm run build`,
look at the screens, and commit everything with the lock.

## Rules

1. **Panels never edit kit files for good.** A needed change goes upstream: a pull request to
   the kit (file + example + DESIGN.md + CHANGELOG + version, as the kit's AGENTS.md says), a release,
   then `kit-sync` in each panel. A temporary local edit (a hotfix that can't wait) is
   allowed; `kit-diff` shows it as `local-edit` until the release lands and the sync merges
   it away.
2. **Panel-specific variation goes through the extension points**, never a kit file:
   - `kit.config.ts`: name, description, icon, number format, identity header;
   - component props (every kit component takes `className` and its documented options);
   - the panel's own components in `components/<panel>/`, built from kit and ui pieces;
   - `app/panel.css`, loaded after `app/globals.css` and `app/kit.css`.
     If none of these fits, the kit is missing an extension point: that is the pull request.
3. **Every panel's CI runs `kit-diff`:** `.github/workflows/kit-diff.yml` (from
   `templates/deploy/kit-diff.yml`), active once the panel's `KIT_REPO` variable is set. It
   checks against the version the lock names, so it fails on drift, never because the kit
   released something newer.

## Worked examples

The kit checkout is `$KIT`, the panel is `$PANELS/fleetwatch`, made from `v1.0.0`.

### A clean update

The kit releases `v1.1.0`: `components/kit/pager.tsx` gets a `pageSize` prop.

```console
$ $KIT/bin/kit-diff.mjs $PANELS/fleetwatch --to v1.1.0
panel: kit 1.0.0 (a1b2c3d)  →  kit 1.1.0 (e4f5a6b, v1.1.0)

upstream-changed (1): changed in the kit only: kit-sync copies it
  components/kit/pager.tsx

1 upstream-changed, 155 unchanged
$ echo $?
0
$ $KIT/bin/kit-sync.mjs $PANELS/fleetwatch --to v1.1.0
kit 1.0.0 (a1b2c3d) → 1.1.0 (e4f5a6b)

copied (changed upstream) (1)
  components/kit/pager.tsx

wrote .kit/lock.json (kit 1.1.0)

── CHANGELOG 1.0.0 → 1.1.0 ──

## 1.1.0 — 2026-12-02
…
```

Upstream changes are copied, the lock says 1.1.0, and the panel commits the result.

### A hotfix in the panel, then upstream

The panel needs a fix in `components/kit/search-input.tsx` today. It edits the file and
commits; `kit-diff` now exits 1:

```console
local-edit (1): changed in the panel only: upstream it, or undo it
  components/kit/search-input.tsx
```

The same fix goes to the kit as a pull request and ships in `v1.1.1`. If the released file is the
panel's file exactly, the two sides agree: `kit-diff --to v1.1.1` reports it `unchanged`, and
`kit-sync` only moves the lock to 1.1.1. If the kit's version of the fix differs, both sides
changed: it is a `conflict`, `kit-sync` merges three ways, and where the two fixes touch the
same lines the author resolves the markers in favour of the kit's.

### Both sides changed different parts

The panel added a line near the top of `components/kit/states.tsx`; `v1.2.0` changed a
function near the bottom. `kit-sync` reports `merged cleanly` and the file has both. The
panel's line is still a local edit, so `kit-diff` keeps listing it until it is upstreamed.

### A scaffold template changed

`v1.2.0` changes `templates/app/layout.tsx`. `kit-sync` leaves the panel's `app/layout.tsx`
alone and prints:

```console
scaffold changed upstream (1): not touched; compare and copy what you want
  app/layout.tsx  (changed, kit: templates/app/layout.tsx)
```

Compare with `git -C $KIT diff v1.0.0 v1.2.0 -- templates/app/layout.tsx` and apply what
applies.

### Everything at once (a recorded run)

A panel from 1.0.0 edited three kit files (`search-input.tsx` at the top, `states.tsx` at the
top, the class string in `tag.tsx`); the kit's next release changed `pager.tsx`, the bottom
of `states.tsx`, the same class string in `tag.tsx` and `templates/app/panel.css`, and added
`new-thing.tsx`:

```console
$ $KIT/bin/kit-diff.mjs $PANELS/testpanel
panel: kit 1.0.0 (4c5c080)  →  kit 1.1.0 (f3caed8, HEAD)

conflict (2): changed in the panel and in the kit: kit-sync merges them
  components/kit/states.tsx
  components/kit/tag.tsx

local-edit (1): changed in the panel only: upstream it, or undo it
  components/kit/search-input.tsx

upstream-changed (1): changed in the kit only: kit-sync copies it
  components/kit/pager.tsx

new-in-kit (1): added to the kit: kit-sync adds it
  components/kit/new-thing.tsx

scaffold changed upstream (1): the panel owns these; look and copy by hand
  app/panel.css  (changed, kit: templates/app/panel.css)

2 conflict, 1 local-edit, 1 upstream-changed, 1 new-in-kit, 152 unchanged
drift: 1 local-edit, 2 conflict. Kit files are changed upstream, not in a panel.
$ $KIT/bin/kit-sync.mjs $PANELS/testpanel
kit 1.0.0 (4c5c080) → 1.1.0 (f3caed8)

copied (changed upstream) (1)
  components/kit/pager.tsx

added (new in the kit) (1)
  components/kit/new-thing.tsx

merged cleanly (your edit + the kit's) (1)
  components/kit/states.tsx

CONFLICT: markers left, resolve by hand (1)
  components/kit/tag.tsx

kept local edits: upstream them (a pull request to the kit), then sync again (1)
  components/kit/search-input.tsx

scaffold changed upstream (1): not touched; compare and copy what you want
  app/panel.css  (changed, kit: templates/app/panel.css)

wrote .kit/lock.json (kit 1.1.0)

── CHANGELOG 1.0.0 → 1.1.0 ──
…
```

`tag.tsx` then held `<<<<<<< panel` / `=======` / `>>>>>>> kit 1.1.0` around the two class
strings; taking the kit's side and re-running `kit-diff` left exactly the two real local edits
(`search-input.tsx`, `states.tsx`) as `local-edit`, and exit status 1, until they go
upstream.

### A breaking change

`v2.0.0` renames `DataTable`'s `rowHref` to `href`. Its CHANGELOG entry has a
`### Migration` section ("rename `rowHref` to `href` in every `DataTable`"); `kit-sync`
prints it, and `npm run typecheck` finds every call site in the panel's own files.
