# ui-kit: an opinionated admin-panel kit

Guidance for contributors and coding agents working on this repo. The theme, components,
layouts and logic for admin panels, with a live showcase. Panels are made from it with
`bin/new-panel` and kept up to date with `bin/kit-sync.mjs`. This repo is the reference and
the source, never a dependency: panels copy it, nothing installs it.

`AGENTS.md`, `CLAUDE.md` and `GEMINI.md` are the same file, byte for byte (real files, not
symlinks): change one, copy it over the other two in the same commit. CI checks it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Stack (exact versions, from package-lock.json)

| Piece                | Version                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| Next.js (App Router) | 16.4.6, `output: "standalone"`                                                                                |
| React / React DOM    | 19.3.1                                                                                                        |
| TypeScript           | 5.9.3, strict                                                                                                 |
| Tailwind CSS         | 4.3.3 (`@tailwindcss/postcss`)                                                                                |
| shadcn               | preset `b5fybI` (style `base-nova`, neutral, amber); CLI 4.23.0 through `npx shadcn@4.23.0` (not a dependency) |
| Base UI              | `@base-ui/react` 1.9.0 (the primitives under `components/ui`)                                                 |
| TanStack Table       | `@tanstack/react-table` **9.2.8** (v9 API)                                                                    |
| TanStack Virtual     | `@tanstack/react-virtual` 3.14.26                                                                             |
| Charts               | Recharts 3.8.0 through shadcn chart                                                                           |
| Command palette      | cmdk 1.1.1                                                                                                    |
| Code editor          | `@uiw/react-codemirror` 4.25.12 (lazy)                                                                        |
| Icons                | lucide-react 1.55.0, plus `assets/icons` (tabler, phosphor)                                                   |
| Theme                | next-themes 0.4.6                                                                                             |
| Docs highlighting    | shiki 4.5.0 (server side, showcase only)                                                                      |
| Lint / format        | eslint 9.39.5 (flat config) + eslint-config-next 16.4.6; prettier 3.9.10 + prettier-plugin-tailwindcss        |
| Tests                | vitest 5.0.3 + Testing Library 16.3.3 + jsdom 30.1.2; Playwright 1.64.0 + `@axe-core/playwright` 4.13.0       |
| Runtime              | Node 24 (alpine, pinned by digest in `templates/deploy/Dockerfile`)                                           |
| Package manager      | npm                                                                                                           |

The kit's own version is in `KIT_VERSION` (and `package.json` `version`).

## Read first

- **`DESIGN.md`** before touching any UI: the single style schema. Add a rule there first,
  then build it.
- **Next 16 docs:** `node_modules/next/dist/docs/`. Never write Next from memory: `params`,
  `searchParams`, `cookies()` and `headers()` are async; `middleware.ts` is `proxy.ts`;
  there is no `next lint`.
- **Base UI, not Radix:** compose with `render={<Link href=… />}` (plus
  `nativeButton={false}` on a `Button`). There is no `asChild`.
- **TanStack Table v9:** `useTable({ features: tableKit, … })`, `table.state`,
  `<table.FlexRender />`; features are registered explicitly in
  `components/kit/data-table.tsx`. v8 examples from memory won't compile; use context7.
- **`docs/kit-sync.md`** before changing any kit file: what a change to it does to the
  panels.

## Layout of the repo

```
app/(docs)/…               showcase: overview, start, foundations, components, patterns, layouts
app/demo/(panel)/…         demo panel ("edgeboard", a fictional edge fleet), built only from the kit
app/mock-backend/          showcase: the demo's stand-in backend (BACKEND_URL points here in dev)
app/api/[...path]/         KIT: /api → BACKEND_URL proxy (runtime env, optional BACKEND_TOKEN)
app/healthz/               KIT: the container's health check
app/globals.css, kit.css   KIT: the preset's tokens; the kit's tones, surfaces, rows, badges, motion
components/kit/            KIT components
components/ui/             KIT: shadcn primitives with the local edits (DESIGN.md Appendix A)
components/theme-provider  KIT
components/examples/       showcase: one file per example, printed verbatim by <Example file=…>
components/docs/           showcase chrome (nav, DocPage, Example, DesignRef, Source)
components/icons/          icons made by bin/icon for this repo (the demo's mark)
hooks/                     KIT hooks
lib/                       KIT logic (api, format, server-api, operator, kit-config, utils, job,
                           thresholds, schedule, column-prefs, selection, commands, shortcuts);
                           showcase only: demo-*, tokens, icon-sets
tests/                     vitest; KIT: setup, design-rules, row-link; the rest test the kit here
e2e/                       Playwright + axe over every docs and demo route
templates/                 SCAFFOLD sources: kit.config.ts, app/layout.tsx, app/panel.css,
                           app/(panel)/*, deploy/*, project/{AGENTS,CLAUDE,GEMINI,DESIGN}.md
kit.manifest.json          every file a panel gets, classed kit or scaffold, plus its packages
KIT_VERSION, CHANGELOG.md  the kit's version and its history
bin/new-panel              makes a panel from a fresh `shadcn create` project (resumable;
                           bin/kit-new-panel.mjs does the work)
bin/release-check.mjs      checks a release: tag, versions, CHANGELOG, manifest
bin/kit-diff.mjs           a panel's drift from the kit (bin/kit-lib.mjs has the logic)
bin/kit-sync.mjs           updates a panel to a kit release
bin/icon                   searches assets/icons; `add` writes an icon component in a panel
bin/normalize-icons.py     rebuilds assets/icons from the downloaded sets
assets/icons/              tabler and phosphor SVGs (MIT, licences alongside) + manifest.json
docs/                      new-panel.md, kit-sync.md, releasing.md
.github/workflows/ci.yml   typecheck, lint, test and build on every push and pull request
```

`kit.manifest.json` is the authority on what is KIT and what is SCAFFOLD; the list above is
the overview.

## Rules

- **Tokens only:** colours through tokens (`bg-ok-bg text-ok-fg`, …), never raw palette
  classes or hex.
- **No clickable text, no native selects or pickers:** enforced by `eslint.config.mjs` and
  `tests/design-rules.test.tsx`. Links are `LinkButton`, `RowLink`, `EntityChip` or
  `Button render={<Link/>}`.
- **States:** every screen designs first load, refresh, empty, no matches and failure
  (DESIGN.md §14).
- **Keyboard:** every control is reachable, named and has the focus ring (DESIGN.md §12).
- **No auth in panels:** access is decided by an mTLS proxy in front of the panel
  (DESIGN.md §15), for example the open-source `mtls` Caddy gateway, which passes the
  verified `X-mTLS-Username` and `X-mTLS-Groups`. No login page, no session.
- **Neutral kit code:** no product, company or host names in kit files; names come from
  `kit.config.ts` and the templates' placeholders. No machine paths in tracked files (a
  test checks).
- **Demo data uses `DEMO_NOW`,** never `Date.now()` during render, so SSR and hydration agree.
- **Examples are real code** shown by `<Example file=…>`; keep them short and copyable.
- **Every project has an icon:** lucide first, else `bin/icon` (DESIGN.md §8). The sidebar
  header is that icon and the name on one line.
- No `any`, no `@ts-ignore`, no `eslint-disable` without a reason in the comment.
- **Every change gets a `CHANGELOG.md` entry and a version bump** (below).

## Adding a kit component

1. The file in `components/kit/` (or a hook in `hooks/`, logic in `lib/`).
2. An example in `components/examples/`, shown with `<Example file=…>` on a showcase page
   (`app/(docs)/components/*` or a pattern). `tests/showcase-coverage.test.ts` fails until it
   is.
3. Its line in `DESIGN.md` §7 (when, how, which file), and a rule in §2–§6 if it brings one.
4. Its entry in `kit.manifest.json` (`"class": "kit"`), and any new package in
   `packages` at the exact version in `package-lock.json` (`tests/kit-manifest.test.ts`
   checks both).
5. A test in `tests/` for its logic and its keyboard behaviour.
6. A `CHANGELOG.md` entry under a new version, and the bump in `KIT_VERSION` and
   `package.json` (`npm pkg set version=X.Y.Z`): a new component is a **minor**.
7. A local edit to a `components/ui` file also goes in DESIGN.md Appendix A.

Re-run the new-panel check (docs/new-panel.md › Checking the kit) after anything that changes
what a panel gets.

## Versioning and updates

The full model, with worked examples, is `docs/kit-sync.md`. The rules:

- **File classes** (`kit.manifest.json`): `kit` files are owned by the kit and kept in sync
  in every panel; `scaffold` files are copied once by `bin/new-panel` and then belong to the
  panel.
- **Semver** in `KIT_VERSION` and `package.json` `version`, always equal:
  - **major:** a breaking change to the API of a kit file (a prop removed or renamed, a
    behaviour a panel must react to, a kit file removed);
  - **minor:** new components, props, hooks, tokens or kit files;
  - **patch:** fixes that need nothing from a panel.
- **Every version has a `CHANGELOG.md` entry** (`## X.Y.Z — YYYY-MM-DD`, newest first). A
  major entry has a `### Migration` section saying what each panel changes.
- **Releases are git tags `vX.Y.Z` on `main`**, made after the release commit. Panels sync to
  tags, not to branches. **Before and after tagging, run `bin/release-check.mjs`** (then
  `bin/release-check.mjs vX.Y.Z --remote origin` once pushed): tag, `KIT_VERSION`,
  `package.json`, `package-lock.json` and CHANGELOG must agree, and the tag must be on the
  remote (`docs/releasing.md`).
- **Panels never edit kit files for good.** A needed change goes upstream: a pull request to the kit,
  a release, then `kit-sync` in the panel. A temporary local edit is allowed; `kit-diff`
  shows it until it is upstreamed or undone.
- **Panel-specific variation** goes through the extension points: `kit.config.ts`, component
  props, the panel's own `components/<panel>/`, and `app/panel.css` (loaded after the kit's
  CSS).
- **Each panel's CI runs `kit-diff`:** `templates/deploy/kit-diff.yml` becomes the panel's
  `.github/workflows/kit-diff.yml`, active once the panel sets the `KIT_REPO` variable.

## Definition of done

- `npm run typecheck`, `npm run lint`, `npm test` and
  `NEXT_DIST_DIR=.next-check npx next build` pass, with no warnings.
- `cmp AGENTS.md CLAUDE.md && cmp AGENTS.md GEMINI.md` passes.
- UI changes: looked at in the browser at 375, 768 and 1280, light and dark; keyboard
  reachable with a visible focus ring; loading, empty and error states exist; `npm run e2e`
  (axe) passes.
- DESIGN.md, the showcase page and the code agree.
- A change to what panels get: the manifest is updated, and the new-panel check passes.
- `CHANGELOG.md` has the entry and the version is bumped.

## Commands

```bash
npm run dev          # http://localhost:3000 (BACKEND_URL → the mock backend)
npm run serve        # production build in .next-serve, served on :3000
npm run lint
npm run typecheck
npm test             # vitest
npm run e2e          # Playwright + axe (first: npx playwright install chromium)
NEXT_DIST_DIR=.next-check npx next build   # a build that can't disturb a running dev server

bin/new-panel <dir> <name> <port>          # make a panel (docs/new-panel.md)
bin/kit-diff.mjs <panel-dir> [--json]      # drift of a panel from this checkout's HEAD
bin/kit-sync.mjs <panel-dir> --to vX.Y.Z   # update a panel to a release
bin/icon search <words>                    # find an icon in assets/icons
bin/release-check.mjs [vX.Y.Z [--remote origin]]   # before/after tagging a release
```

## Contributing

- Fork, branch from `main`, keep one change per pull request, and include the
  `CHANGELOG.md` entry and version bump with it (the release tag is made by a maintainer
  after merge).
- Everything in "Definition of done" passes locally before you open the pull request; CI
  runs the same checks.
- Security issues: report them privately to the maintainer rather than in a public issue.
- By contributing you agree that your work is released under the MIT licence (`LICENSE`).
