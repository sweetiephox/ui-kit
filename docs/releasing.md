# Releasing the kit

A release is one commit on `main` that bumps the version and adds its `CHANGELOG.md` entry,
tagged `vX.Y.Z` and pushed. Panels depend on that tag: `kit-sync --to vX.Y.Z` refuses
anything else, the onboarding checks it out, and every panel's drift workflow
(`templates/deploy/kit-diff.yml`) clones the tag its `.kit/lock.json` names. A version
that is merged but not tagged, or tagged but not pushed, breaks the drift check of every
panel made from it.

`bin/release-check.mjs` checks that a release agrees with itself. It reads the kit at a
commit through git (never the working tree):

- `KIT_VERSION` is `X.Y.Z`, and `package.json` `version`, `package-lock.json` `version` and
  its root package's `version` are the same;
- the newest `CHANGELOG.md` entry is `## X.Y.Z — YYYY-MM-DD` with a real date, newer than
  the entry below it, and a major version has a `### Migration` section;
- `kit.manifest.json` is valid at that commit (paths, classes, exact package versions);
- with a tag: the tag is `vX.Y.Z` for that same version, and is on `main`;
- with `--remote <name>`: the remote has the tag, at the same commit;
- without a tag: the work tree is clean, and the version's tag, if it already exists, is on
  HEAD (an existing tag elsewhere means the version was not bumped).

It exits 1 and lists every problem, 2 on an error (no such tag), else 0.

## Steps

1. On a branch: the change, its `CHANGELOG.md` entry under the new version and the bump
   (`echo X.Y.Z > KIT_VERSION && npm pkg set version=X.Y.Z && npm install`, which also
   updates `package-lock.json`). Everything in AGENTS.md › Definition of done passes,
   including the new-panel check (docs/new-panel.md › Checking the kit) when what panels
   get changed.
2. Merge to `main`, then on a clean, up-to-date `main`:

   ```bash
   bin/release-check.mjs                      # HEAD agrees with itself; not tagged yet
   git tag -a vX.Y.Z -m "ui-kit X.Y.Z"
   bin/release-check.mjs vX.Y.Z               # the tag is that version, on main
   git push origin vX.Y.Z
   bin/release-check.mjs vX.Y.Z --remote origin   # the public tag is the same commit
   ```

3. Check what panels will see: `git ls-remote --tags origin vX.Y.Z` lists it, and a scratch
   panel's `bin/kit-diff.mjs <panel> --to vX.Y.Z` runs.

A tag is never moved or deleted once pushed: panels may already be locked to it. A wrong
release is fixed by the next patch version.
