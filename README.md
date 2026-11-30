# ui-kit

An opinionated kit for building admin panels: the operator-facing web UIs that sit in front of
a backend service and let people look at lists, open a record, change a setting or launch a
job. It is a Next.js app with a theme, some sixty components, page patterns, a typed API
layer and a hardened server side, plus a live showcase that documents every piece with
running examples.

**It is copied, not installed.** There is no npm package. A new panel is a fresh Next.js
project that `bin/new-panel` fills with the kit's files; afterwards `bin/kit-sync.mjs`
brings it up to newer kit releases, with a lock file and a three-way merge so local edits
are never lost silently. Each panel owns its code, builds on its own and can diverge where
it has to.

Version: [`KIT_VERSION`](KIT_VERSION), history in [CHANGELOG.md](CHANGELOG.md).

## Quick start

You need Node 24 or newer, npm and git.

```bash
git clone <this repo> ui-kit && cd ui-kit
npm ci
npm run dev        # http://localhost:3000
```

The dev server points the demo's backend at a built-in mock, so everything works offline.

| Route            | What                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------- |
| `/`              | what the kit is and the decisions it makes                                             |
| `/start`         | the new-panel checklist                                                                |
| `/foundations/*` | colour (read live from the CSS), typography, layout, motion, icons                     |
| `/components/*`  | buttons, badges, inputs, selects, navigation, overlays, feedback, data display, lists, tables, charts |
| `/patterns/*`    | list page, detail page, create and edit, settings, dashboard, states, data, scale, copy, access |
| `/layouts`       | the demo's screens                                                                     |
| `/demo`          | "edgeboard", a fictional edge-node fleet panel built only from the kit                 |

## What's in it

- **Theme:** the shadcn `base-nova` preset (neutral with an amber accent), light and dark,
  extended with semantic tones (`ok`, `warn`, `danger`, `info`, …), surfaces, row styles,
  badges and a single, quiet motion language. Colours are always tokens, never hex.
- **Primitives** (`components/ui/`): shadcn components on [Base UI](https://base-ui.com),
  with the kit's local edits recorded in `DESIGN.md` Appendix A.
- **Kit components** (`components/kit/`): app shell with a collapsible sidebar, page
  header, breadcrumbs, list and data tables (TanStack Table v9) with sorting, column
  visibility and row selection, a virtualised table, cursor pager, filter bar and chips,
  search, single and multi selects, a date field, status badges and chips, entity chips,
  facts and key-value grids, stats and deltas, meters, bar lists, time-series and threshold
  charts (Recharts), day and week schedules, job progress, confirm dialogs (with
  type-to-confirm), undo toasts, a notifications bell, a command palette (cmdk), a lazy code
  editor (CodeMirror), copy buttons, secret fields, a leave-without-saving guard, and the
  loading, empty, no-match and error states every screen needs.
- **Hooks and logic** (`hooks/`, `lib/`): live data with polling, back-off and a freshness
  indicator; search state kept in the URL; cursor paging; selection that survives paging;
  commands and keyboard shortcuts; a typed API client written once over a `Fetcher`, used by
  the browser (through `/api`) and by Server Components (straight to the backend); FastAPI
  error formatting; number, size and time formatting; thresholds and schedules;
  `safeHref` for links that come from data.
- **Server side:** a same-origin `/api/*` → `BACKEND_URL` proxy (runtime config, optional
  bearer token the browser never sees, body limit, timeouts, redirect rewriting, hop-by-hop
  and security headers handled), a nonce-based Content-Security-Policy in `proxy.ts`,
  CSRF protection for writes, an optional shared secret proving requests came through the
  access proxy, and `/healthz`.
- **Templates** (`templates/`): what a new panel starts with: `kit.config.ts`, the root
  layout, a panel route group with loading, error and not-found pages, a hardened
  Dockerfile and `compose.yml` (read-only root, dropped capabilities, resource limits,
  loopback-only port), a GitHub Actions `kit-diff` workflow, and `AGENTS.md`/`CLAUDE.md`/
  `GEMINI.md`/`DESIGN.md` for the panel.
- **Icons:** lucide first; when it lacks something, `bin/icon` searches the bundled Tabler
  and Phosphor sets (about 9,000 SVGs) and writes a React component for the one you pick.

## Making a panel

```bash
npx shadcn@4.23.0 create -t next -p b5fybI -n my-panel --no-monorepo
<path to ui-kit>/bin/new-panel my-panel my-panel 8080 --example list
cd my-panel
npm run typecheck && npm run lint && npm test && npm run build
git add -A && git commit -m "Panel from ui-kit"
```

`new-panel` copies every file listed in `kit.manifest.json` from the kit's **HEAD commit**
(check out a release tag first for a release), installs the kit's packages at their exact
versions and writes `.kit/lock.json`, which records the kit version and a hash of every file.
`--example list` adds a working list page with a stub backend to start from. The full walk
through, from naming the panel to deploying it, is [docs/new-panel.md](docs/new-panel.md).

### Keeping it in sync

Files come in two classes. **kit** files (components, hooks, most of `lib/`, the CSS, the
`/api` proxy, the lint rules) stay owned by the kit; **scaffold** files (`kit.config.ts`, the
layout, the panel's routes, deploy files, docs) are copied once and then belong to the panel.

```bash
<kit>/bin/kit-diff.mjs my-panel                 # what drifted, file by file
<kit>/bin/kit-sync.mjs my-panel --to v1.1.0     # update kit files to a release tag
```

`kit-sync` copies files only the kit changed, keeps files only the panel changed, merges
three ways where both did, prints the npm commands for changed packages and the CHANGELOG
entries in between, and refuses to run on a dirty work tree. A fix a panel needs in a kit
file goes upstream as a pull request, ships in a release, and comes back with `kit-sync`.
Details and worked examples: [docs/kit-sync.md](docs/kit-sync.md).

## Design rules, in brief

The single source of truth is [DESIGN.md](DESIGN.md); the showcase illustrates it.

- **Tokens only.** Colour, radius and shadow come from tokens; a state word maps to a tone
  once (`defineStatuses`), and every screen uses that mapping.
- **No clickable text, no native selects or date pickers.** Links are buttons, rows or
  entity chips; selects and dates use the kit's components. ESLint and a test enforce it.
- **Every screen designs its states:** first load, refresh, empty, no matches and failure,
  with copy an operator can act on.
- **Keyboard first:** every control is reachable, named and shows a focus ring; menus and
  dialogs trap and return focus; ⌘K finds pages and entities.
- **Dangerous actions confirm, and undo where they can.** Writes whose outcome is unknown
  say so instead of retrying.
- **Responsive without sideways scroll:** checked at 375, 768 and 1280 px, light and dark.
- **No login in panels.** Access is decided by an mTLS proxy in front of the panel, which
  checks the client certificate and passes the verified identity in a header
  (`kit.config.ts` `operatorHeader`, default `X-mTLS-Username`). The sibling open-source
  project `mtls`, a Caddy client-certificate gateway, does exactly this, but any proxy that
  sets the header and a shared `PROXY_SECRET` (required in production: without it a panel
  answers 503) works.

## Scripts

```bash
npm run dev          # dev server with the mock backend
npm run serve        # production build served on :3000, mock backend enabled
npm run typecheck    # tsc --noEmit
npm run lint         # eslint (flat config, with the kit's design rules)
npm test             # vitest + Testing Library
npm run e2e          # Playwright + axe over every route (first: npx playwright install chromium)
npm run format       # prettier

bin/new-panel <dir> <name> <port> [--example list]
bin/kit-diff.mjs <panel-dir> [--to vX.Y.Z] [--json]
bin/kit-sync.mjs <panel-dir> --to vX.Y.Z
bin/icon search <words>    |   bin/icon add <set>/<name> [dir]
```

## Tech stack

Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript (strict), Tailwind CSS
4, shadcn on Base UI, TanStack Table 9 and Virtual 3, Recharts 3, cmdk, CodeMirror 6,
lucide, next-themes, shiki (showcase only); ESLint 9, Prettier, Vitest, Testing Library,
Playwright with axe. Exact versions are pinned in `package.json` and listed in
[AGENTS.md](AGENTS.md).

## Docs

| File                                   | What                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------- |
| [DESIGN.md](DESIGN.md)                 | the style schema: every rule a screen follows, linked to the showcase   |
| [AGENTS.md](AGENTS.md)                 | working on the kit: stack, layout, rules, adding a component, versioning (`CLAUDE.md` and `GEMINI.md` are identical copies) |
| [docs/new-panel.md](docs/new-panel.md) | making a panel                                                          |
| [docs/kit-sync.md](docs/kit-sync.md)   | versions, the lock, `kit-diff` and `kit-sync`, upstreaming a change     |
| [CHANGELOG.md](CHANGELOG.md)           | every version, newest first                                             |

## License

[MIT](LICENSE) © 2026 sweetiephox.

The bundled icon sets in `assets/icons/` are MIT-licensed by their authors:
[Tabler Icons](https://tabler.io/icons) © Paweł Kuna and
[Phosphor Icons](https://phosphoricons.com) © Phosphor Icons. Their licence texts are in
`assets/icons/LICENSE-tabler` and `assets/icons/LICENSE-phosphor`.
