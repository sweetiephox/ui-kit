# Changelog

Every kit version, newest first. An entry is `## X.Y.Z — YYYY-MM-DD`; a major version has a
`### Migration` section. Panels read the entries between their version and the one they sync
to (`bin/kit-sync.mjs` prints them). Old entries are never edited.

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
