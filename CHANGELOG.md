# Changelog

Every kit version, newest first. An entry is `## X.Y.Z — YYYY-MM-DD`; a major version has a
`### Migration` section. Panels read the entries between their version and the one they sync
to (`bin/kit-sync.mjs` prints them). Old entries are never edited.

## 2.1.0 — 2026-12-01

- **Loading animations play at least half a second.** Skeletons, refresh spinners, busy
  buttons and the palette's "searching" row stay on screen 500ms once shown; a sooner
  answer waits out the rest (`lib/min-duration.ts`, new `hooks/use-min-duration.ts`,
  `usePoll`, `ConfirmDialog`, the bulk runner, `Freshness`, the command palette). Tests
  wait up to 3s for async UI (`tests/setup.ts`). `usePoll`
  takes `showing` for a caller that already shows data (`useLive` passes it for its seed).
- **Dialog and card footers no longer show a vertical stripe.** Their translucent
  `bg-muted/50` was blended per 256px GPU tile and rounded apart; they use opaque
  `bg-popover-tint` (new token) and `bg-table-tint`.

## 2.0.0 — 2026-12-01

Fixes from a full review of 1.0.0. Major because production panels now refuse to serve
without a proxy secret, and the drift check fails on a deleted kit file.

### Migration

- **Set `PROXY_SECRET`** in the panel's env_file (`secrets/panel.env`) and have the proxy
  send it (Caddy: `header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET}`). In production a
  panel without it answers 503 to everything but `/healthz`; `KIT_DEMO_MODE=1` disables the
  check for demos only.
- **Copy `templates/proxy.ts` over your `proxy.ts`** (scaffold: sync lists it, doesn't write
  it). It now checks the proxy for pages too, not only `/api`.
- **Add `<ThemeColor />`** inside `ThemeProvider` in `app/layout.tsx`
  (`import { ThemeColor } from "@/components/kit/theme-color"`), and optionally use
  `themeColorTags()` for `viewport.themeColor` (see `templates/app/layout.tsx`).
- **`kit-diff` exits 1 when a kit file is missing.** Restore it, or upstream its removal.
- Lists that refetch on filter changes can pass `stale` to `ListTable` while showing the
  previous result (see `components/examples/node-list.tsx`).

### Security and data safety

- Proxy provenance is checked for pages, `/api` and server-side `backend()` reads, and
  fails closed in production (`lib/proxy-trust.ts`, `proxy.ts`, `lib/server-api.ts`).
- Writes whose success body breaks off or isn't JSON are "outcome unknown", never
  retryable, in the browser client and in `backend()` (`decodeBody`).
- `ListTable` rows from a previous result are inert (`stale`): no selection, no row
  actions, so a bulk action can't target a row from the wrong filter.
- `kit-sync` never overwrites a panel file with a `.kit` side file, validates everything
  before writing, and rolls back if a write fails; `new-panel` checks everything first and
  resumes an interrupted run at the same commit; a directory in the way stops before any
  write.
- `bin/icon add` refuses to replace a different icon (`--as`, `--force`).

### Components

- New `ThemeColor`: the browser chrome follows an explicit theme choice.
- `Pager`: `labels="sequence"` (Previous/Next) for non-time sorts; an empty page reads "No
  rows on this page · N total".
- `ConfirmDialog` / `AlertDialog`: stay inside short viewports, actions always reachable.
- Columns menu: columns hidden by the viewport width say so ("Shown from 1280px wide").
- `/` routes to the visible search, opens a closed filter sheet, else the palette.
- `DataTable` page-size changes keep one pagination state; `usePoll` backoff resets per
  resource, on reload and on success; `useCursorPager` ignores a repeated cursor.
- `TimeSeries` uses a real time axis with ticks independent of samples; `DayStrip`
  announces what it draws; `DateTimeField` keeps a time typed before the day; `Freshness`
  renders deterministically until hydration; impossible dates are refused.
- Cron day fields follow Vixie semantics for steps; explicit fires with offsets land on
  their UTC day.

### Showcase, docs and tooling

- Demo: saving no longer drops edits made in flight; Settings saves merge by revision and
  rebase on conflict; Undo after Discard can't overwrite a newer draft; demo backend fixes
  for drain/undo, restore, the certificate warning window, job sizes, utilisation and
  webhook validation; detail pages refresh while a node is changing state.
- Dark code blocks meet contrast; navigation examples lead to real places.
- The browser suite runs in CI, in both themes, failing on page and hydration errors.
- `bin/release-check.mjs` and `docs/releasing.md`: tag, versions and CHANGELOG must agree.

## 1.0.0 — 2026-11-30

The first public release.

- **Theme:** the shadcn `base-nova` preset (neutral, amber) with the kit's tones, surfaces,
  rows, badges and motion (`app/globals.css`, `app/kit.css`), dark mode through
  next-themes.
- **Components** (`components/kit/`): app shell and nav, page header, crumbs, list and
  data tables (TanStack Table v9), virtual table, pager, filter bar and chips, search,
  select and multi-select, date field, segmented control, status badges and chips, entity
  chips, facts and key-value grids, stats, meters, bar lists, time series and threshold
  charts, day and week schedules, job progress, confirm dialog, undo toast, notifications
  bell, command palette, code editor, copy button, secret field, leave guard, empty, loading
  and error states.
- **Hooks and logic:** `useLive`/`usePoll` (polling with freshness), cursor pager, search
  state in the URL, row selection, column visibility, commands and shortcuts, a typed API
  client over one `Fetcher` for browser and server (`lib/api.ts`, `lib/server-api.ts`),
  number and time formatting, thresholds, schedules, `safeHref`.
- **Server side:** the `/api` → `BACKEND_URL` proxy (optional `BACKEND_TOKEN`, body limit,
  timeouts, redirect rewriting, panel-owned security headers), a nonce-based CSP in
  `proxy.ts`, an optional `PROXY_SECRET` check and same-origin writes
  (`lib/proxy-trust.ts`), `/healthz`.
- **Showcase** (`app/(docs)`): foundations, components, patterns and layouts, each with
  live examples; a demo panel (`/demo`, the fictional "edgeboard" fleet) on a mock backend.
- **Tooling:** `bin/new-panel`, `bin/kit-diff.mjs`, `bin/kit-sync.mjs` (lock file, three-way
  merge), `bin/icon` over the bundled Tabler and Phosphor sets (MIT).
- **Templates:** a panel's scaffold (`kit.config.ts`, layout, routes, Dockerfile, compose,
  a GitHub Actions `kit-diff` workflow, agent docs and `DESIGN.md`).
