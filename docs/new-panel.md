# Starting a new panel

A panel is its own Next.js project made from this kit. It gets every kit file (and keeps them
in sync later) plus a scaffold it owns. Allow about ten minutes; most of it is `npm`.

You need: Node 24 or newer, git, network access to the npm registry, and a checkout of this
kit with no uncommitted changes you want in the panel (the panel gets the kit's **HEAD
commit**, not the working tree; check out a release tag, `git checkout v1.0.0`, for a
release; `bin/release-check.mjs v1.0.0` confirms the tag and its versions agree,
[releasing.md](releasing.md)).

Create the panel where its repository will live, with the git identity you commit as
already configured for that location.

In the commands, `KIT` is the kit checkout, `<name>` the panel's name (lowercase letters,
digits and dashes) and `<port>` the host port compose will publish on `127.0.0.1`.

The same seven steps are the showcase's `/start` page; this file has the detail.

## 1. Create the project

```bash
cd <where panels live>
npx shadcn@4.23.0 create -t next -p b5fybI -n <name> --no-monorepo
```

This makes `<name>/` with Next, Tailwind, the preset's theme and a git repo with nothing
committed. Don't add components or edit anything yet.

## 2. Copy the kit in, check it, commit

Still in the parent directory:

```bash
$KIT/bin/new-panel <name> <name> <port> --example list   # --example is optional
cd <name>
npm run typecheck && npm run lint && npm test && npm run build
git add -A && git commit -m "Panel from ui-kit $(node -p 'require("./.kit/lock.json").version')"
```

`bin/new-panel`:

1. copies every file in `$KIT/kit.manifest.json` from the kit's HEAD: the **kit** files
   (`components/kit`, `components/ui`, `hooks`, the kit's `lib`, `app/globals.css`,
   `app/kit.css`, `app/api`, `app/healthz`, `next.config.ts`, `eslint.config.mjs`, the
   design-rule tests) and the **scaffold** files (`kit.config.ts`, `app/layout.tsx`,
   `app/panel.css`, `app/(panel)/*`, `vitest.config.ts`, `Dockerfile`, `compose.yml`,
   `.github/workflows/kit-diff.yml`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `DESIGN.md`), filling `<name>`,
   `<PORT>` and the kit version into the templates;
2. deletes `app/page.tsx` (the scaffolder's sample; `app/(panel)/page.tsx` is `/` now), and
   `components/ui/native-select.tsx` if the project has one;
3. writes **`.kit/lock.json`**: the kit's name, version, commit and the SHA-256 of every file
   it copied;
4. installs the manifest's packages at the kit's exact versions (this also replaces the
   scaffolder's `@types/node` 20, which vitest 5 refuses), and adds the `typecheck` and
   `test` scripts. This step is `bin/kit-packages.mjs`: it reads the manifest at the commit
   the lock names (the kit's HEAD, never the working tree), refuses any package name that
   is not a plain npm name (`name` or `@scope/name`) or any version that is not an exact
   `X.Y.Z` (no ranges, tags, `github:` or `npm:` specs), and passes each `name@X.Y.Z` to
   `npm i` as its own argument; then it uninstalls the manifest's `packages.remove` that
   the project has (the scaffolder's `shadcn` CLI);
5. adds `secrets/` to the panel's `.gitignore` if it is not there: `compose.yml` reads
   `secrets/panel.env` (`PROXY_SECRET`, `BACKEND_TOKEN`) as its `env_file`, and it must
   never be committed;
6. with **`--example list`**, copies a working list page to start from (the manifest's
   `examples`, at the same commit): `app/(panel)/items/` (page, client view, loading),
   `lib/items-api.ts` (types, `createItemsApi`, the URL's filters),
   `lib/items-server-api.ts`, `lib/items-stub.ts` (sixty fixed rows) and a stub backend,
   `app/mock-backend/[...path]/route.ts`, which answers 404 in a production build. These
   are the panel's own files from the start: not in the lock, never touched by `kit-sync`.
   It refuses, writing nothing, if any of them exists.

Everything that can be checked is checked before the first write: every path in the manifest
(relative, inside the panel, never through a symlink; [kit-sync.md](kit-sync.md) ›
kit-sync), every destination (a directory where a file goes is refused), the packages, and
the example (an unknown name, or any of its files already in the panel, stops it). Nothing is
written when one of those fails.

**An interrupted run resumes.** Once the checks pass, `new-panel` writes
`.kit/new-panel.json`, a run record with the kit commit, the arguments and the steps done
(install, packages, example), and removes it when the last step finishes. If a step fails
(npm offline, a registry error), fix the cause and run **the same command** again: it reads
the record and finishes the remaining steps against the same kit commit, even if the kit
checkout has moved on. A run with other arguments is refused while the record exists.
(`bin/kit-new-panel.mjs` holds these steps; `bin/new-panel` checks its arguments and calls it.)

It refuses a project that has `.kit/lock.json` and no run record (a finished panel): an
existing panel is updated with `bin/kit-sync.mjs` ([kit-sync.md](kit-sync.md)).

All four checks pass on a fresh panel. `npm run dev` shows the shell with an empty
Overview; with the example, run it against the stub backend and open `/items`:

```bash
BACKEND_URL=http://127.0.0.1:3000/mock-backend npm run dev
```

Commit `.kit/lock.json` with everything else: it is how `kit-diff` and `kit-sync` know what
the panel was given.

From here on, edit only scaffold files and the panel's own files, never a kit file
([kit-sync.md](kit-sync.md) › Rules).

## 3. Name it and lay out the sections

**`kit.config.ts`:** `description`, `icon` (lucide first; else
`$KIT/bin/icon search <words>`, then `$KIT/bin/icon add <set>/<name>` run in the panel),
`numbers`, and `operatorHeader` if the proxy uses another header. Record the mark in
`DESIGN.md` › Icons.

**Nav:** the `NAV` groups in `app/(panel)/layout.tsx`; one item per section, never an action
or a sub-page (with the example, add `/items`). Turn on `commandPalette` once there are more
than a handful of pages.

## 4. Declare the status vocabulary once

`lib/statuses.ts` with `defineStatuses`, one entry per state word the backend sends, each on
a kit tone. List them in `DESIGN.md` › Tokens. (The example keeps its `ITEM_STATUS` in the
view; move it here.)

## 5. Type the API once, for both sides

`lib/<name>-api.ts` with `createApi(fetcher)` over the kit's `request` (browser) and
`backend` (Server Components), every path and type in one place. `lib/items-api.ts` from
the example, or the demo's `lib/demo-api.ts` in the kit, is the pattern. Entities other
pages link to get `defineEntities` (`EntityChip`).

## 6. Build the first screen from a pattern

Most panels start with a list: `app/(panel)/<section>/page.tsx` fetching page 1 on the
server, then a client view with `FilterBar`, `ListTable` and `Pager`, with its own
`loading.tsx`. Rename the example's `items` to your entity, or copy the kit showcase's
`/patterns/list-page` (it shows the demo's whole view). The route group's `loading.tsx`,
`error.tsx` and `not-found.tsx` are already there.

## 7. Run it behind the access proxy

**Deploy:** `compose.yml` sets `BACKEND_URL`; secrets go in `secrets/panel.env`
(`PROXY_SECRET`, `BACKEND_TOKEN`), which `.gitignore` keeps out of the repo. The port is
published on `127.0.0.1` only; the mTLS proxy is the one way in.

**`PROXY_SECRET` is required in production.** The access proxy proves itself by sending it
as `X-Proxy-Secret` on every request; the panel checks it before rendering any page
(`proxy.ts`), before forwarding any `/api` call, and before any server-side backend read
(`lib/server-api.ts`), all through `lib/proxy-trust.ts`. A request without it gets 403, so
a process that reaches the port directly can neither read panel data through the backend
credential nor claim an identity. A production panel with no `PROXY_SECRET` at all fails
closed: 503 for every page and `/api` call, and an error in its log. `/healthz` is the one
open path (compose's health check calls it on `127.0.0.1`). `npm run dev` checks nothing.
With the `mtls` Caddy gateway, which already sets `X-mTLS-Username` (and `X-mTLS-Groups`),
add the secret to the panel's site:

```caddy
reverse_proxy 127.0.0.1:<port> {
	header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET}
}
```

with the same value as `PANEL_PROXY_SECRET` in Caddy's environment and `PROXY_SECRET` in
`secrets/panel.env`. (`KIT_DEMO_MODE=1` turns the check off in production for a demo with no
proxy, as the kit's showcase does; never set it in a deployment.) The image is built from
`Dockerfile` and named by `IMAGE`. Delete the example's `app/mock-backend` and
`lib/items-stub.ts` once `BACKEND_URL` points at the real backend.

**CI:** `.github/workflows/kit-diff.yml` checks the panel's kit files against the locked kit
version on every pull request (an edited or deleted kit file fails it). It is skipped until the repository variable `KIT_REPO` holds
the kit's clone URL; set it to turn the check on. Add your own build-and-test workflow
next to it.

Run step 2's checks again, look at every screen at 375, 768 and 1280, and commit.

## Checking the kit

After a change to what panels get (a kit file, the manifest, a template, `bin/new-panel`),
run steps 1 and 2 (with and without `--example list`) in a scratch directory outside both repos, against a commit of the kit. Every
check must pass on the fresh panel before the change is released.
