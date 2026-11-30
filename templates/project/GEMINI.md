# <name>

<!-- One paragraph: what this panel is for, who uses it, which backend it fronts. -->

An admin panel built on ui-kit, the admin-panel kit. **This panel follows the kit at the
version in `.kit/lock.json` (made at <KIT_VERSION>); the kit's `DESIGN.md` and `AGENTS.md`
are authoritative.** This file holds only what is specific to this panel. `AGENTS.md`,
`CLAUDE.md` and `GEMINI.md` are the same file, byte for byte: change one, copy it over the
others in the same commit.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Read first

- The kit's `DESIGN.md` (the style schema) and `AGENTS.md` (stack, rules, definition of
  done), at the version this panel is on: `git -C <kit> show v<version>:DESIGN.md`.
- This panel's `DESIGN.md`: its statuses, entities and screens.
- `node_modules/next/dist/docs/` for any Next API; Base UI's `render`, not `asChild`;
  TanStack Table v9.

## Kit files and this panel's files

`.kit/lock.json` lists every file that came from the kit, with its class:

- **kit** files (`components/kit/*`, `components/ui/*`, `hooks/*`, most of `lib/*`,
  `app/globals.css`, `app/kit.css`, `app/api`, `app/healthz`, `next.config.ts`,
  `eslint.config.mjs`, `tests/setup.ts`, `tests/design-rules.test.tsx`,
  `tests/row-link.test.tsx`): **never edit them for good.** A change goes to the kit as a
  pull request, then comes back with `bin/kit-sync.mjs`. A temporary edit shows up in
  `bin/kit-diff.mjs` until then.
- **scaffold** files (`kit.config.ts`, `app/layout.tsx`, `app/panel.css`, `app/(panel)/*`,
  `vitest.config.ts`, `Dockerfile`, `compose.yml`, `.github/workflows/`, these docs): this panel's own.
- Everything this panel adds lives in its own files: `components/<name>/`, `lib/<name>-*.ts`,
  its routes under `app/(panel)/`, CSS in `app/panel.css`.

## Updating the kit

From the kit checkout (see the kit's `docs/kit-sync.md`):

```bash
bin/kit-diff.mjs <this-panel>                 # what drifted
bin/kit-sync.mjs <this-panel> --to vX.Y.Z     # update; read the CHANGELOG it prints
```

Then `npm run typecheck && npm run lint && npm test && npm run build`, and commit the result
with `.kit/lock.json`.

## Layout

```
app/(panel)/        the panel's routes (layout with AppShell and NAV, loading, error, not-found)
components/<name>/  this panel's own components
lib/                kit logic, plus this panel's api (createApi over request/backend) and statuses
```

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

## Deployment

The panel is reached only through the mTLS access proxy (for example the `mtls` Caddy
gateway), which sets `X-mTLS-Username` and proves itself with `X-Proxy-Secret`:

```caddy
reverse_proxy 127.0.0.1:<PORT> {
	header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET}
}
```

`PROXY_SECRET` (the same value) goes in `secrets/panel.env`. **It is required:** a
production panel without it answers 503 to every page and `/api` request, and one with it
answers 403 to any request that lacks the header (pages, `/api` and server-side backend
reads alike; `lib/proxy-trust.ts`). Only `/healthz` is open, for the container's health
check. `npm run dev` needs neither.

## Domain rules

<!-- What an agent must know about this panel's data and backend that the kit can't say:
     the backend's base URL and auth, what a 202 job looks like here, which writes are
     dangerous, naming of entities. Keep it to facts. -->
