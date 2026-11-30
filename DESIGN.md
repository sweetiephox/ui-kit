# Design: the admin kit (the style schema)

This file is **the single style schema** for every admin panel built on this kit. It describes
what `app/globals.css`, `app/kit.css`, `components/ui/*` and `components/kit/*` do, and the
rules that decide which one a screen uses. The showcase (`npm run dev`, then
http://localhost:3000) renders all of it live; each section links its routes. When this file,
the code and the showcase disagree, fix whichever is wrong until all three match, in the same
change.

A panel's own `DESIGN.md` holds only its domain additions (its statuses, entities, screens).
It never overrides this file. A reviewer checks a layout against this file, section by
section.

Contents: [1 Direction](#1-direction) · [2 Interaction shapes](#2-interaction-shapes) ·
[3 Tokens](#3-tokens) · [4 Type](#4-type) · [5 Spacing and layout](#5-spacing-and-layout) ·
[6 Controls and rows](#6-controls-and-rows) · [7 Components](#7-components) ·
[8 Icons](#8-icons) · [9 Motion](#9-motion) · [10 Alignment](#10-alignment) ·
[11 Responsive](#11-responsive) · [12 Accessibility](#12-accessibility) ·
[13 Voice and copy](#13-voice-and-copy) · [14 States](#14-states) · [15 Access](#15-access) ·
[Appendix A: Local overrides](#appendix-a-local-overrides-to-componentsui) ·
[Appendix B: Enforced rules](#appendix-b-enforced-rules)

## 1. Direction

Showcase: `/`, `/layouts`, the demo panel under `/demo`.

An operator's console for infrastructure people run: what state each thing is in, what
changed, what needs a hand. Dense, factual, calm. Neutral greys, one amber accent, numbers
that line up. Trouble is the only loud thing on screen: a quiet fleet looks quiet, a failing
thing is the first thing you see.

- **Always:** a state and its cause readable at a glance; every value says how old it is;
  every control looks like a control; nothing moves unless you asked it to.
- **Never:** clickable text; a colour-only signal; a hero number; gradients; card-per-fact
  grids; a layout that jumps while data loads; a login page.

The demo panel ("edgeboard", a fictional edge fleet) is built only from the kit and is the
reference for every rule below.

## 2. Interaction shapes

Showcase: `/components/buttons`, `/components/navigation`, `/patterns/list-page`.

### No clickable text

Nothing that looks like plain text is clickable, except the two ways up: PageHeader's back
link (a muted "‹ <parent>" with a chevron) and the top bar's breadcrumb crumbs, both in
fixed places on every page. No coloured, underlined or hover-underlined
text links anywhere: table cells, prose, breadcrumbs, cards, toasts, empty states. Every
interactive thing is one of these, and only these:

| Need                                                  | Use                                                                          | Looks like                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------ |
| An action (save, retry, show more, clear, expand)     | `Button`                                                                     | a button                       |
| Navigation to another entity                          | `EntityChip` (`components/kit/entity-chip.tsx`, kinds from `defineEntities`) | bordered pill: icon · name · → |
| A row that opens a detail page                        | the **whole row** (`row-host` + `RowLink`; `ListTable`/`DataTable rowHref`)  | row lights up on hover/focus   |
| Navigation that reads as an action ("All 37", "Open") | `LinkButton` (a real `<a>` drawn as a Button) or `Button render={<Link/>}`   | a button                       |
| A number that opens a filtered list                   | `Stat href`: the whole stat cell is the link                                 | cell lights up on hover/focus  |
| Going up a level                                      | `PageHeader back`: a quiet "‹ <parent>" link (named "Back to <parent>")      | muted text + chevron (the one exception) |
| An external page                                      | outline `xs`/`sm` Button with `ExternalLinkIcon` (inline-end)                | a button                       |
| Section nav, tabs, segmented, filter chips, toggles   | as they are                                                                  | controls                       |

- **Breadcrumb ancestors are muted crumbs.** Each crumb above the current page is a
  `BreadcrumbLink` rendering a `Link`: muted, it turns `text-foreground` on hover (no surface,
  no underline), with the focus ring for the keyboard. The
  current page is plain `font-medium` text, and the nav group's name ("Fleet") is a label,
  since it has no page. "Back to …" in the page header stays the primary way up.
- ✗ "Open it on the <u>Nodes</u> page." ✓ "Open it from Nodes. [Nodes →]". ✗ a name in a
  table cell as underlined text. ✓ the name as plain `font-medium` text and the whole row
  opens it. ✗ a › chevron button at the end of a row. ✗ `Button variant="link"` (removed
  from `components/ui/button.tsx`).
- **Graphic links:** marks in a chart, a timeline or a week grid may be links. They are shapes
  with a focus ring, a tooltip and an `aria-label`, not text (`ThresholdChart` points,
  `DayTimeline` marks, `WeekGrid` cells).
- Table rows that expand in place toggle as a whole: the row is `row-host`, its leading
  chevron button stretches its hit area over the row, chips keep their own click. Its name is
  "Show/Hide …" with `aria-expanded`, not "Open …".
- A standalone show/hide row is a `Disclosure` (`DISCLOSURE_ROW`: bordered `h-8` row with a
  leading chevron), never bare words.
- Table sort headers are `h-6` controls with a hover fill and the sort icon, not bare header
  text.

### Rows that open

A row that opens something is one target, the whole row (`components/kit/row-link.tsx`):

- The row gets `row-host` (kit.css: `position: relative`, pointer, hover and keyboard-focus
  fill `muted/50`, 150 ms colour transition) and holds one `RowLink`:
  `<RowLink href label="Open <thing>" />`, a real `next/link` stretched over the row with an
  **inset** focus ring, so it is never clipped. The first and last row of a `surface` take
  its corner radius.
- Because it is a real link: Tab stops on every row, Enter opens, ↑/↓ move to the
  previous/next row, ⌘/Ctrl-click and middle-click open a new tab, right-click offers "Open
  in new tab". Its accessible name is "Open <thing>".
- Chips, buttons, inputs, menus and tooltip triggers inside the row are lifted above the link
  (kit.css), so they keep their own click and never open the row. Positioned wrappers that
  are not controls (`data-slot="overflow-wrap"`, `data-row-pass`) let the click through.
- `ListTable` puts the RowLink in the first column without a `hidden` class; `DataTable` in
  the first visible cell. A selection checkbox column never takes it.
- **Rows that open nothing get neither:** no hover, no pointer. `TableRow` has no default
  hover (≠ shadcn), so a clickable row is recognisable at a glance.
- The same goes for a stat cell (`Stat href`, `hrefLabel`).
- Text in a row-link row can't be drag-selected; copyable values belong on the detail page or
  in a `CopyButton`.

## 3. Tokens

Showcase: `/foundations/color` (reads the values live from `app/globals.css` and
`app/kit.css`).

The theme is shadcn preset **`b5fybI`** (style `base-nova`, Base UI, neutral, amber). Its
tokens are in `app/globals.css`; everything the kit adds is in `app/kit.css`, imported from
it. Both are kit files: a panel never edits them, its own CSS goes in `app/panel.css`.
Every colour is a token; never a raw palette class (`text-red-500`) or a hex in a component.

| Role          | Token / class                                                    | Use                                                                                |
| ------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Page          | `bg-background`                                                  | the page                                                                           |
| Surface       | `surface` (`bg-card ring-1 ring-foreground/10 rounded-xl`)       | tables, panels, stat strips, lists                                                 |
| Hairline grid | `surface-divided`                                                | stat strips, definition lists                                                      |
| Inset rows    | `bg-muted/50`                                                    | table header row, hovered row, footers                                             |
| Text          | `text-foreground` / `text-muted-foreground`                      | body / meta, labels, ancestors                                                     |
| Border        | `border` (`border-border`), dashed for off / archived / former   | chips, inputs, inner frames                                                        |
| Popup         | `bg-popover ring-1 ring-foreground/10 shadow-popup`              | menus, popovers, selects, dialogs, sheets, toasts: they float above the page       |
| Accent        | `primary` (amber)                                                | **only**: the screen's main action, selection (active nav, tab, filter), the mark  |
| Chart value   | `--chart-value` (`text-chart-value`)                             | a chart's value line: darker amber in light (contrast on white), `primary` in dark |
| Status tones  | `ok` `info` `warn` `danger` `neutral`, each with `-fg` and `-bg` | `StatusBadge`, notices, dots                                                       |

| Tone      | Means                       | Examples                           |
| --------- | --------------------------- | ---------------------------------- |
| `ok`      | finished as expected        | complete, serving, passing         |
| `info`    | in progress / informational | running, provisioning, refreshing  |
| `warn`    | works but needs a look      | degraded, stale, near a limit      |
| `danger`  | broken now                  | failed, down, expired              |
| `neutral` | no verdict                  | paused, pending, disabled, unknown |

- **A warning is never amber**: `warn` is orange (hue ~45) because the primary is amber (hue
  ~90). Nothing but the accent is amber.
- `-fg` is for text on its `-bg` tint and clears WCAG AA in both themes. A panel's statuses
  map to tones once, with `defineStatuses` (§7 Badges); never pick a tone per call site.
- **Dark mode** is the `.dark` class (`next-themes`, system by default, `d` toggles). Every
  token has a dark value; nothing is styled with `dark:` raw colours. `color-scheme` follows
  the class (kit.css); the root layout's `viewport.themeColor` gives the browser chrome the
  page background per system scheme (the one place colours are literal: a meta tag can't
  read a token).
- **Charts:** the series that matters is `--chart-value`, context is `muted-foreground`. More
  than three series → a table.
- Light `--muted-foreground` is `oklch(0.54 0 0)`, not the preset's 0.556 (Appendix A).

## 4. Type

Showcase: `/foundations/typography`.

Inter (latin + cyrillic) and Geist Mono via `next/font` (`app/layout.tsx`). Sentence case
everywhere, no ALL-CAPS labels. Number columns (right-aligned cells), `Time`, stats and badges
are `tabular-nums`, never whole tables: Inter's tabular figures widen the hyphen too, so
"eu-west" would read "eu - west".

| Role                                      | Exact classes                                                        |
| ----------------------------------------- | -------------------------------------------------------------------- |
| Page title                                | `text-2xl font-semibold tracking-tight` (`PageHeader`)               |
| Identifier title (a node, a key)          | `font-mono text-xl font-semibold` (`PageHeader mono`)                |
| Section title                             | `text-base font-semibold` (`Section`, h2)                            |
| Card title                                | `text-base font-medium` (`CardTitle`, an h2; `as` changes the level) |
| Subsection title                          | `text-sm font-medium`                                                |
| Body, table cell, controls                | `text-sm` (form controls: `text-base md:text-sm`)                    |
| Table header                              | `text-xs font-medium text-muted-foreground` (`TableHead`, `h-9`)     |
| Meta, hints, captions                     | `text-xs text-muted-foreground`                                      |
| Mono identifiers (names, ids, cron, keys) | `font-mono text-xs` (`text-sm` in inputs and code)                   |
| Stat value                                | `text-2xl font-semibold tabular-nums` (`Stat`)                       |
| Numbers                                   | `tabular-nums`, right-aligned in tables, missing `—` (`DASH`)        |

- **Form controls on phones:** every text-entry or picker control (Input, Textarea,
  InputGroup and its addon text, Select and Combobox triggers, MultiSelect, DateField) is
  `text-base` below `md` and `text-sm` from `md`, so iOS doesn't zoom on focus and one form
  never mixes 16px and 14px. Mono controls follow the same sizes.
- **One formatter:** `lib/format.ts` (`num`, `percent`, `compact`, `bytes`, `dur`, `ago`,
  `until`, `slot`, `fullStamp`, `withUnit`, `money`, …). A number and its unit are joined by a
  no-break space (`withUnit`, `NBSP`), so "300 ms" never splits; `ago` / `until` use `dur`'s
  letters ("4m ago", "3d ago", "in 12m"); booleans read Yes/No; money always 2 places. Grouping comes from `kit.config.ts numbers` (default
  en-US `2,870`); minus is U+2212; durations `4m 12s`, `1h 07m`. Never `toLocaleString` in a
  component. Showcase: `/patterns/data` (the formatter table).
- Long identifiers wrap after `@ _ . -`, never mid-word; an email keeps its domain whole. **Chips are one line**: an
  `EntityChip` is always 24px; a name too long for its column is cut with an ellipsis and the
  whole name is its tooltip.
- Prose is `text-sm leading-6`, `max-w-prose` / `max-w-3xl`.

## 5. Spacing and layout

Showcase: `/foundations/layout`, `/components/navigation`, `/patterns/detail-page`,
`/patterns/settings`, `/patterns/scale`.

- **4px grid.** Steps in use: `gap-1` (chips in a row), `gap-1.5/2` (icon↔label, inline
  groups), `gap-3/4` (fields, section header↔body), `gap-6` (cards: 24px beside and below each other, stacked `CardGrid`s too), `gap-8`
  (page sections).
- **Page column** `PAGE_CONTAINER` (`components/kit/app-shell.tsx`):
  `max-w-[96rem] px-4 sm:px-6 lg:px-8 pt-6 pb-6` (as much below the last block as above
  the first: the shell's footer band, not the page, holds a FormBar), a grid with `gap-8`. Prose keeps
  `max-w-prose`; a form that would get too wide goes in a `MainAside` with its live status
  beside it, not in a narrow centred column.
- **Paddings:** surface/card body `p-4`; list rows inside a surface `px-3 py-2.5`
  (`sm:px-4`); stat cells `p-4`; dialogs `p-4 gap-4`; inline notices `px-3 py-2`.
- **Page header** (`PageHeader`): optional back button, then the title row (title + `meta`
  badges left, `actions` right), then one muted description line (`max-w-3xl`), with `status`
  (a live line such as `Freshness`) beside it on the right. Actions are `sm` buttons, the main
  action included. Phones: one action stays on the title line; two or more go below the
  description. Header → content: list pages `gap-6`; sectioned pages `gap-8`.
- **Surfaces, two levels only:** the page is `bg-background`; everything framed on it is a
  `surface` or `surface-divided`. Header rows, footers and hovered rows inside use
  `bg-muted/50`. No nested surfaces: an inner frame is `rounded-lg border`. Borders over
  shadows; shadows only on floating things (menus, popovers, dialogs, toasts).
- **Radius grows with size:** `rounded-md` for chips and small controls, `rounded-lg` for
  controls (`--radius` 0.625rem), `rounded-xl` for cards, tables and toasts, `rounded-4xl` for
  pill badges and filter chips.

### Shell

- `AppShell` on the shadcn Sidebar: the product mark on top (`ProductMark`: the panel's icon
  on an amber tile and its name on **one line**, no subtitle), grouped nav (`NavGroup[]`,
  icons as elements, a `badge` only for a count that needs action, with `badgeLabel` saying what it counts
  ("32 need attention"): read with the link, and in the icon rail a dot with the label in
  the tooltip; both may be live client components), an optional
  `OperatorBadge` at the foot. The header and footer have **no lines** and shadcn's `p-2`: the
  product tile and the operator avatar (both 32px, 18px glyphs) sit 16px from the sidebar's left edge (8px in the
  48px icon rail; the padding animates with the fold). The footer is 68px, and
  `--shell-foot-h` matches it, so a FormBar band's top meets the footer's top. Folding animates the width and that padding only.
  It folds only from the top bar's toggle or ⌘B: no hover strip along its edge
  (`SidebarRail` is not used).
  bottom. Every shell line (top bar, sidebar edge, FormBar) is
  `border-shell-line`: one solid colour. Dark `--border` is translucent white, which renders
  lighter over the lighter sidebar than over the page. A sticky `h-12` top bar holds the sidebar toggle, the
  breadcrumb, the command palette button and the theme toggle; every top-bar control is a
  32px ghost button (the palette button icon-only on phones). The browser chrome's colour
  follows the theme: the root layout's `viewport.themeColor` (`themeColorTags()`,
  `lib/theme-color.ts`) picks by the system scheme for the first paint, and **`ThemeColor`**
  (`theme-color.tsx`, mounted once inside `ThemeProvider` in the root layout) sets every
  theme-color tag to a theme the reader chose, and puts them back on "system". Pass the `sidebar_state` cookie
  as `defaultOpen`. It collapses to an icon rail (⌘B) and becomes a sheet below `md`; between
  `md` and `lg` it folds to the rail (`autoCollapse`, on by default with `collapsible="icon"`;
  an offcanvas shell opts in and folds away).
- **Sidebar links are sections, never actions or sub-pages.** Create, edit and detail pages
  live under their section's path (`/nodes/new`, `/nodes/ams-edge-01/edit`), keep the section
  highlighted, and are reached from buttons on the section's pages.
- **Breadcrumb:** group (a label) / section / sub-pages; the ancestors are ghost-button links (§2). `AppShell crumbs` renames path
  segments (`new`, `edit` default to New / Edit); `SetCrumb` lets a page name a segment at
  runtime (`PanelBreadcrumb`); `NotFoundCrumb` ends a 404 with "Not found". Phones show the
  last crumb, `sm` adds the first, `lg` the middle ones.
- **Only `#main` scrolls.** The shell is one screen tall (`h-dvh`, `overflow-clip`, which is
  not a scroll container, so a `#hash` jump can't scroll the top bar away). A new pathname
  resets `#main` to the top; search-param changes keep the position. `html`/`body` have
  `overscroll-behavior: none`; `#main` bounces (`contain`). Under it is the footer band
  (`#shell-foot`), where a page's FormBar goes: it never scrolls or bounces, and the
  scrollbar ends above it. Scrollbars are thin and token-coloured, and `#main` reserves
  its gutter so short and tall pages line up (kit.css).
- Sticky page bands span the page padding (`-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8`),
  so a surface's edge never peeks beside them.

### One scroller per band

- **The page is the scroller.** Inside a horizontal band of the page at most one region
  scrolls on its own; two side-by-side regions never both scroll. Stack them, make one side a
  non-scrolling sticky summary, or move the long list below, into a tab or a Sheet.
- **`MainAside`** (`components/kit/layout.tsx`): a main column plus an aside from `lg`
  (`width` sm 18/20rem · md `minmax(18rem,30%)` · lg `minmax(22rem,36%)` · half), stacked
  under `lg` (`asideFirst` puts it above on phones). The aside is `lg:sticky` at `STICKY_TOP`
  (`lg:top-4`, the one sticky offset) and never has its own `overflow-y-auto` / `max-h`; an
  aside that can be taller than the window passes `sticky={false}`.
- **Nothing swallows the wheel.** No `overscroll-contain` / `overscroll-none` in the page: on
  a box that doesn't overflow it blocks page scrolling. `FadeScroll` sets none;
  `FadeScroll contain` (popovers) contains the wheel only while it really overflows. ui
  popups may contain.

### Side by side

Widgets next to each other share the band's height and divide its width deliberately; a
short widget next to a tall one is a layout bug.

| Situation                           | Do                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| Several cards of similar weight     | `CardGrid` (`min` 16/20/24/28rem, `cols` 2–4): `auto-fit`, cards stretch to the row height |
| A form + its live status / summary  | `MainAside` (sticky aside)                                                                 |
| One short fact next to a big widget | move it into the `PageHeader` meta or a `StatGrid` strip above                             |
| Two long lists                      | stack them (full width each) or tabs                                                       |

Never `grid-cols-2` with one tall and one short child, never `items-start` on cards meant to
be equal, never a fixed height to fake equality.

### Scale

Every list and panel still works with 100+ entries. Nothing grows unbounded (showcase:
`/patterns/scale`):

| Where                                               | Use                                                                                                        |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A page list (server-paged)                          | `ListTable` + `Pager` (cursor paging, `useCursorPager`)                                                    |
| One long client list (10k+) that scrolls as a whole | `VirtualTable`                                                                                             |
| A short list on a detail page or in a card          | `CappedList` / `useCapped` + `ShowAllButton`: first 10, then "Show all N <noun>"; never for one hidden row |
| A list inside a fixed frame (popover, aside, sheet) | `FadeScroll` with a `max-h-*`: scrolls inside, fades the edge where more is hidden, focusable and named    |
| Chips / badges in a row, field or cell              | `OverflowList`: at most 2 lines (`lines={1}` in a table row), then "+N more"                               |

- Wide content truncates with the full text as `title`. A table that can't fit scrolls inside
  its own frame (a named, focusable region with an edge fade), never the page.
- A pick from more than 15 options is searchable: `MultiSelect` (`searchAt`) or
  `SearchSelect` (§6 Dropdowns).

## 6. Controls and rows

Showcase: `/components/buttons`, `/components/badges`, `/components/selects`,
`/foundations/layout`.

| Thing                                       | Height                                            | Shape                                                                        |
| ------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------- |
| Button default / `sm` / `xs`                | `h-8` / `h-7` / `h-6`                             | `rounded-lg` (smaller: `rounded-md`); text `text-sm` / `text-sm` / `text-xs` |
| Icon button `icon` / `icon-sm` / `icon-xs`  | 32 / 28 / 24 px                                   | same                                                                         |
| Input, Select, Combobox trigger, search     | `h-8`                                             | `rounded-lg`                                                                 |
| Filter chip (`FilterChips`, `FILTER_CHIP*`) | `h-7`                                             | `rounded-4xl`; selected `border-primary/60 bg-primary/15`                    |
| Segmented / Tabs                            | track `h-8`, items `h-7`                          | track `rounded-lg`, inset focus ring, scrolls without a scrollbar            |
| Control inside a dense table / popover      | `h-7` (`sm`)                                      | `rounded-md`                                                                 |
| EntityChip                                  | `h-6` (one line; the name truncates)              | `rounded-md`                                                                 |
| Pill badge (`StatusBadge`, ui `Badge`)      | compact `h-5` 12px · regular `h-6` 13px           | `rounded-4xl`                                                                |
| Tag                                         | compact `h-5` 11px · regular `h-6` 13px           | `rounded-sm`                                                                 |
| Table row, **regular**                      | **44px** incl. border (`--row-h`)                 | every `ListTable` / `DataTable` page list                                    |
| Table row, **dense**                        | **36px** incl. border (`table-dense`, head `h-8`) | tables inside cards, popovers, dialogs, sheets                               |

- **Row geometry is derived, not nudged:** `--row-h` (44px; `table-dense` 36px) includes the
  1px border; the cell padding is `--row-pad-y = (row-h − 1px − 24px) / 2`, the same above
  and below, so the 24px line sits exactly on the row's centre (kit.css). A cell holding the
  row menu (a 28px button) sets `--row-line: 1.75rem`, so its padding derives from that line
  and the row stays 44px.
- **One control height per density.** Every control in one row of controls has the same
  height. Regular density (filter bars, toolbars, forms, the save bar): `h-8`, the buttons in
  that row included. Dense (inside a table row, popover, sheet list): `h-7`. Page-header and
  Section actions are one row of `sm` buttons. Never mix `h-7` and `h-8` in one row.
- **Button variants:** `default` (amber) only for the screen's main action, and Save only
  while there is something to save (outline otherwise); `outline` for every other action and
  all navigation buttons; `ghost` for icon buttons in rows and toolbars (row menu ⋯, copy);
  `destructive` only in confirm dialogs and destructive menu items; `secondary` unused.
  Disabled primary is `bg-muted text-muted-foreground`, not amber at half opacity.
- Icons in buttons use `data-icon="inline-start|inline-end"`; never a `→` typed in text.

### Dropdowns

All dropdowns are the kit's; the OS's are never used. No native `<select>`, `<datalist>`, or
`type="date|time|datetime-local|month|week|color"` anywhere (lint and a test reject them).
One family, one popup surface (`rounded-lg bg-popover p-1 ring-1 shadow-md`, items
`min-h-8 rounded-md`, check mark right, portal, keyboard ↑/↓, type-ahead, Enter, Esc). A
Select list is at most 20rem tall, then scrolls. Popovers pad `p-3 gap-2`.

| Pick                                         | Use                                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| one value from a short fixed list            | `SelectField`                                                                                      |
| filter values with facet counts, one or many | `MultiSelect` (one width, `w-40`; searchable past 15 options)                                      |
| one from many (> 15), searchable             | `SearchSelect` (Combobox; opens with all options, filters as you type)                             |
| a UTC day / day + time                       | `DateField` / `DateTimeField` (Calendar popover + `HH:MM` input, sans `tabular-nums` like the day) |
| actions on a row                             | `RowMenu` (DropdownMenu)                                                                           |

A Select or Combobox trigger is named with `aria-labelledby` pointing at the `FieldLabel`'s
`id`, not `htmlFor` (a label click would open the popup).

### Badges

One system, two sizes, picked by where the badge sits, not by each call site (CSS variables
in kit.css):

- **compact** (default): inside table rows, dense lists, chip lines, menus. Pill `h-5` 12px;
  tag `h-5` 11px (the pill's height, so a tag and a pill share a line).
- **regular**: anything not on a row: the page header's title line, Section and Card headers,
  definition lists (`Definition`, `Facts`), stat cells, Dialog / Sheet / ConfirmDialog
  headers. Pill `h-6` 13px (a chip's height); tag `h-6` 13px.
- A container opts in with `data-badge-size="regular"`; a `<table>` (and
  `data-badge-size="compact"`) switches back, so a table inside a card stays compact. The
  `size` prop on `StatusBadge` and `Tag` overrides the place. Never hand-roll a badge: use
  `PILL_CLASS` (`status-badge.tsx`) or `TAG_CLASS` (`tag.tsx`) for a custom word.
- EntityChips are controls, not badges: always `h-6`.

## 7. Components

Primitives are shadcn `components/ui/*` (the full set, with the kit's local edits in
Appendix A), composed with Base UI's `render` prop, never `asChild`; a `Link` rendered as a
`Button` passes `nativeButton={false}`. Everything below is in `components/kit/` unless it
names another file. Each family says when to use it, how, and where it is shown.

### Shell and navigation

Showcase: `/components/navigation`, `/components/overlays` (palette).

- **`AppShell`** (`app-shell.tsx`, with `shell-nav.tsx`, `theme-toggle.tsx`,
  `sidebar-auto-collapse.tsx`, `nav-trail.tsx`): every panel's layout (§5 Shell). It mounts
  the skip link, the trail recorder and the toast page-change hook itself; a panel never
  mounts them again.
- **`PanelProvider`** (`panel-context.tsx`): the server's `now` (`useNow`) so relative times
  agree between server and client, and runtime crumb names. Without a server `now`, `useNow`
  is null through the server render and hydration, then the browser clock; an unknown `now`
  prints "—", never "NaN". Wrap the panel layout in it.
- **`PageHeader` / `Section`** (`page-header.tsx`). **PageHeader back:** `back={{href, label}}`
  renders "‹ <label>": muted `text-sm` with a chevron (`gap-0.5`), no frame, darker on hover
  (its name is "Back to <label>"; the one plain text link in the kit); with a recorded trail (`NavTrailRecorder`) it retraces the
  real previous page, named by its `metadata.title` (the part before " · "). Every detail
  page has one. `Section id` links its h2 through `aria-labelledby`.
- **The way back keeps the view:** filters written by `useSearchState` are kept in the trail
  (`syncTrailUrl`; call it after any own `history.replaceState`), and back on a list the row
  that was opened gets focus.
- **`PanelBreadcrumb`, `SetCrumb`, `NotFoundCrumb`** (`crumbs.tsx`), **`BreadcrumbTrail`**
  (`shell-nav.tsx`, the drawn trail, for previews): §5 Shell.
- **Tabs** (`components/ui/tabs.tsx`) and **`Segmented`** (`segmented.tsx`): one tab style
  app-wide, the segmented track (muted `h-8` track, `h-7` items, the active one raised on
  `bg-background`, inset focus ring). There are no underline tabs; `variant="line"` renders
  the same track. Tabs switch content; `Segmented` switches a view of the same content (a
  radiogroup with one Tab stop, ←/→ move and select; `labelledBy` for a visible title). A tab
  may carry a muted count and an inline-start icon.
- **`JumpNav` / `JumpChip`** (`jump-nav.tsx`): in-page jumps on long pages (Settings), a
  filter-pill look with a leading `#`, never an EntityChip.
- **`EntityChip`** + **`defineEntities`** (`entity-chip.tsx`): navigation to another entity.
  `h-6 rounded-md border bg-background px-1.5 text-xs`, kind icon `size-3 muted`, the name
  (truncates, tooltip = full name), optional `trailing` muted text, then `ArrowRightIcon`.
  `muted`: dashed border, grey text (off, archived). A panel declares its kinds once:
  `defineEntities({ node: { icon, href: ({ name }) => …, mono: true } })` returns `Chip`,
  `hrefFor`, `iconFor`; that is the only URL mapping. Don't put a chip to the row's own
  target in a row that opens it.
- **`CommandPalette`** (`command-palette.tsx`, `AppShell commandPalette`) + `useCommands`
  (`hooks/use-commands.ts`, `lib/commands.ts`): ⌘K / Ctrl+K and a "Search ⌘K" button in the
  top bar. The list (cmdk, `command-palette-body.tsx`) loads in an idle moment after the page
  or at the first open, whichever is first. It lists the page's own commands (`useCommands([...])`, grouped, verbs first),
  recent pages from this tab's trail, the nav and the theme. Every word typed must appear in
  a row's label or keywords. Enable it in panels with more than a handful of pages or with
  page actions people repeat. Global keys (`lib/shortcuts.ts`): `/` search, `d` theme,
  ⌘B sidebar, ⌘K palette; single letters never fire while typing or inside a menu or dialog.
- **Palette search:** panels plug entity search in with `usePaletteSearch({ id, name,
search(q, signal), listHref })`, mounted in the layout: debounced, aborted when superseded,
  results grouped under `name`, the first result highlighted, plus "Search <name> for …".
  Recent rows show their filters ("Nodes · down, eu-west"). `AppShell paletteIndex` adds
  static rows (the docs index), shown once something is typed; `paletteCommandGroups` limits
  page commands. `/` focuses the page's search box, else opens the palette. "The page's
  search box" is one the reader can use (`slashSearchTarget` in `lib/shortcuts.ts`): the
  first enabled, rendered SearchInput; a copy in a hidden desktop filter row never takes
  the key. On a phone whose search sits in the closed filter sheet, `/` opens the sheet
  with focus in its search box.

### Buttons and links

Showcase: `/components/buttons`.

- ui `Button` (§6 variants and sizes), `ButtonGroup`.
- **`LinkButton`** (`link-button.tsx`): navigation drawn as a Button, outline by default.
  Page-header navigation buttons carry the target section's sidebar icon inline-start.
- **`CopyButton`** (`copy-button.tsx`): ghost `icon-sm`; its icon turns into a check when
  copied, and a failure toasts.
- **`RowLink`** (`row-link.tsx`): §2 Rows that open.

### Badges and tags

Showcase: `/components/badges`.

- **`StatusBadge` / `StatusDot`** + **`defineStatuses`** / `statusOf` (`status-badge.tsx`):
  every state word. A panel maps its states to tones and labels once
  (`lib/statuses.ts`: `defineStatuses({ serving: { tone: "ok", label: "Serving" }, … })`);
  unknown values fall back to `UNKNOWN_STATUS` (neutral). The badge always has a tone icon
  and the word; a dot is `size-2` and only beside a word. Busy states may spin their icon.
- **`Tag`** (`tag.tsx`, the only tag): descriptive words (a role, a kind, a version).
  `TAG_CLASS`; `fill` (`bg-muted text-foreground/70`) for words, `dashed` for "not the
  normal case".
- ui `Badge`: a plain word or count with no state behind it; a state is always a
  `StatusBadge`.

### Inputs and forms

Showcase: `/components/inputs`, `/patterns/create-edit`, `/patterns/settings`.

- shadcn **`Field*`** (`components/ui/field.tsx`) is the one field family: `Field`,
  `FieldLabel`, `FieldDescription`, `FieldError`. "(optional)" is a
  `<span className="font-normal text-muted-foreground">` inside `FieldLabel`.
- `Input`, `InputGroup` (units as an inline-end addon), `Textarea` (grows to `max-h-72`, then
  scrolls), `Switch` (with its word), `Checkbox`, `RadioGroup`.
- **`SecretField`** (`secret-field.tsx`): a read-only secret (a token, a webhook secret),
  masked, with Reveal and Copy. Regenerating goes through a `ConfirmDialog` beside it. Never
  `type="password"` (password managers offer to save it): a text input showing dots while
  hidden, the real value in the page only once revealed, with `autocomplete="off"` and the
  password-manager opt-outs (`data-1p-ignore`, `data-lpignore`, `data-bwignore`).
- **`SearchInput`** (`search-input.tsx`): every list's search, 16rem (`sm:w-64`) everywhere;
  `/` focuses it; its clear button's room is reserved only while there is text.
- **`CodeEditor`** (`code-editor.tsx`, `code-editor-impl.tsx`): CodeMirror, lazy-loaded
  (`next/dynamic`, no SSR), one chunk per language (`code-editor-python.tsx`,
  `code-editor-json.tsx`; a new language is one more such file), `language` python or json, optional `completions`. Geist Mono
  12px on a 20px line; the frame reserves its height before the editor loads. Wrapped lines
  hang one indent step past their own indentation; the gutter row spans the whole wrapped
  line. Its content is a tab stop (read-only too), so the keyboard can reach and scroll it.
- **Save bar** (`FormBar`, `form-bar.tsx`): every create and edit form ends with it, in the
  shell's footer band under the page (rendered inside the form; it moves there and its
  buttons keep the form through the `form` attribute; in a docs example frame it stays
  sticky in place), opaque, always rendered: status `text-xs` left ("No unsaved changes." /
  "N unsaved changes"), then Discard / Cancel (outline), then Save / Create (primary only
  while dirty). Its buttons are `h-8`. It is rendered inside its `<form>`. No second Save in
  the page header. Popovers above it use `formBarPadding()` so they flip instead of covering
  it; toasts start above it (`--form-bar-clearance`).
- **Save bar, more:** every create form, editor and settings page ends with it, at every
  width. `errors` lists server messages no field shows. ⌘S / Ctrl+S presses its submit
  button (never in a code editor or a dialog). Buttons are 40px on touch screens. Edit forms:
  Discard (in place, with Undo) · Cancel (leaves) · Save.
- **Save bar height:** at least `--shell-foot-h` (56px under its 1px line, `py-3` around
  32px buttons), the sidebar footer's height, so
  their top lines meet.
- **Leaving with unsaved edits** (`useLeaveGuard` + `LeaveGuardDialog`, `leave-guard.tsx`):
  every editor calls `useLeaveGuard(dirty)` and renders the dialog. Tab close or reload gets
  the browser prompt; an in-app link to another page asks "Discard your changes?" first
  (Cancel focused); new-tab clicks, same-page links, `#…` jumps and downloads (a `download`
  link, a `blob:` or `data:` URL) pass. Keep the guard on while
  saving (`useLeaveGuard(dirty)`); leaving mid-save asks. `guard.done(to)` never leaves the
  form in the history, and does nothing once the page has been left. **Navigation from code goes through `useGuardedPush()`**
  (`leave-guard.tsx`), never a bare `router.push`, so it asks a dirty editor too (the command
  palette, chart points and timeline marks do).
- **Server errors on fields:** a 422's `detail` goes through `fieldErrors` (`lib/api.ts`)
  onto each field's `FieldError`; focus moves to the first field with an error.
- **Errors no field shows:** `fieldErrors(error, FIELDS)` → `{ fields, other }`: fields onto
  their `FieldError`, `other` to `FormBar errors`; focus the first invalid field, else the
  bar's status.
- **Settings rows:** one row shape laid out by its card's width (container query): label (with
  its key in muted mono) and one help sentence on the left, the control and a reset slot on
  the right, then one reserved note line (range and default, or the error). Changes are
  reviewed in a `ConfirmDialog` listing "label · old → new".
- **Settings rows, more:** a reset slot ("Reset to 14 days") while the value isn't the
  default; errors keep the range and unit ("Out of range: 1–60 days · default 14"); Discard
  offers Undo; the page is a `<form>`, so Enter opens the review.

### Selects and pickers

Showcase: `/components/selects`.

`SelectField`, `MultiSelect` (`SelectOption`), `SearchSelect`, `DateField` /
`DateTimeField`: when to use which is §6 Dropdowns. `DateField` takes `today` from the
server's `now`, never the browser clock. Its calendar (react-day-picker,
`date-field-calendar.tsx`) loads when the browser is idle after the field mounts, or on hover
or focus of the trigger. `DateTimeField` takes either order: a valid time typed before any
day is kept ("Pick a day to go with 14:30.") and given to the day when it is picked.

### Filters

Showcase: `/components/tables` (FilterBar), `/patterns/list-page`.

- **`FilterBar`** / `FilterField` / `FilterLabel` / `FilterToggle` (`filter-bar.tsx`) with
  `FilterChips` (`filter-chips.tsx`), `SearchInput` and `MultiSelect`: every list with a
  filter uses it (no hand-built toolbars). Order: the primary chip group or segmented view
  toggle (`primary`, its own line), then the field row: **search first**, then selects, then
  toggles, then "Clear filters" last. One row above the table, `gap-x-4 gap-y-3`,
  `items-end`, wraps; every field label is `FilterLabel` (`h-4 text-xs`), every control
  `h-8`.
- "Clear filters" is an outline `h-8` button, always rendered, disabled while nothing is set
  (`active`), so setting the first filter never moves the table; Clear focuses the first
  control. Below `md` the field row moves into a "Filters" sheet; a bar with a single search
  field keeps it inline.
- A yes/no filter is `FilterToggle`, never a bare checkbox. Facet options with count 0 are
  disabled. The list's count ("135 nodes") is `text-xs muted` under the surface.
- Filter state lives in the URL (`useSearchState`, `hooks/use-search-state.ts`), so a
  filtered list is a link.

### Tables

Showcase: `/components/tables`, `/patterns/list-page`, `/patterns/scale`.

- **Which table.** `DataTable` (`data-table.tsx`, TanStack Table v9 with `tableKit`): a client
  list up to a few thousand rows, paged, sorted and searched in the browser. `ListTable`
  (`list-table.tsx`): the server pages and sorts (`sort` as the API string, `Pager` +
  `useCursorPager` in its `footer`). `VirtualTable` (`virtual-table.tsx`, TanStack Virtual):
  one long client list (10k+) that scrolls as a whole; one-line rows of fixed `--row-h`, a
  sticky header, no selection. Past that, page on the server.
- Both page tables are a `surface`, header `bg-muted/50` `h-9`, regular rows, whole-row links
  with `rowHref` / `rowLabel`, skeleton rows inside real cells (same 44px, no shift; two-line
  rows pass `skeletonClassName`), an empty row centred with the header hidden, numbers
  `align: "end"`, first/last column `pl-4`/`pr-4` so text lines up with the frame.
  `ListTable multiline` top-aligns every cell; `mobileRow` gives phones a list of two-line
  rows below `sm`. Sortable heads are one component for every table (`SortHead`,
  `sort-head.tsx`). Raw `<table>`s use the same `Table*` primitives and `table-dense`.
- **Columns menu** (`columnsKey`, `ColumnsMenu` / `TableToolbar` in `columns-menu.tsx`,
  `hooks/use-column-visibility.ts`, `lib/column-prefs.ts`): a "Columns" outline button (`h-8`,
  the toolbar's height) at the
  toolbar's right with checkbox items. The row's name is `hideable: false`. Offer it on wide
  tables whose columns serve different readers, not on 3-column tables. The choice is per
  table in localStorage (`kit:<panel>:columns:<key>`, versioned, only hidden ids stored; every
  kit storage key is per panel through `panelStorageKey`, so two panels on one origin never
  share one); the server
  and the first paint use the defaults, so markup never mismatches. The menu hides where
  `mobileRow` takes over. A column hidden by width (`hidden xl:table-cell`) keeps that rule;
  below its width the menu says so ("Shown from 1280px wide" under the item, the reader's
  tick kept) and counts it as hidden ("Columns, 1 hidden"), so the menu, its count and the
  table agree (`ColumnOption.shownFrom`, `ColumnVisibility.hiddenByWidth`).
- **Selection** (`hooks/use-row-selection.ts` + `selection` + `bulkActions`;
  `row-select.tsx`, `lib/selection.ts`): only when there is a bulk action worth having. A
  checkbox column first; the row link moves to the first data cell. The checkbox sits on a
  hit layer over its cell (`data-select-hit`), so a near miss never opens the row.
  Shift-click selects a range on screen; the header checkbox covers the page (indeterminate
  when part of it is selected). Keyed by row id: polls, sorting and paging keep it; a new
  filter clears it (`resetKey`); rows that vanish drop out (`rowIds`).
- **Hrefs from data pass `safeHref`** (`lib/safe-href.ts`): `rowHref`, `Stat href`, row-menu
  items, notifications, timeline marks, chart points and palette items accept same-origin
  app paths only. Anything else (`https://…`, `//host`, a scheme) renders without a link.
- **`BulkBar`** (`bulk-bar.tsx`): sticky at the bottom of the scroller under the table: "N
  nodes selected" (with "· 1 on another page" / "· 3 on other pages" when the selection
  reaches rows not on screen), outline `sm` actions (destructive last), Clear. It sits above a FormBar and
  lifts toasts above itself (`--bulk-bar-clearance`). A destructive bulk action confirms with
  `ConfirmDialog` listing the names, and naming the off-page ones (`offPageNote`: "2 of them
  are on other pages: a, b."; `bulkActions` receives `{ offPage }`); past `BULK_TYPE_THRESHOLD` (10) the reader types
  `bulkConfirmPhrase` ("delete 12 nodes"). Then `toastUndo` restores exactly those rows.
- **Bulk actions, more:** actions are `BulkButton`s through `useBulkRunner`: one at a time,
  `aria-disabled` while running (no double submit). When the bar goes away with focus in it,
  focus moves to the table (`tableHome`). ↑/↓ move between row checkboxes, Esc clears.
  Drain-like actions confirm when `bulkNeedsConfirm` (off-page rows, or more than 10). A
  reset says "Selection cleared: filter changed". Every bulk and single write offers Undo
  (`toastUndo` with the inverse call). Phones: "Select all on page"; 44px targets on touch.
- **List loading and paging:** `ListTable loading` with rows dims them, sets `aria-busy` and
  the toolbar says "Searching…"; never stale rows under a fresh count. The page is in the URL.
- **Stale rows are inert:** while the rows on screen answer another query than the current
  one (a filter, sort or page on its way, or its request failed), `ListTable stale` disables
  the row checkboxes and "select all", drops `rowEvents`, and gives cells `ctx.stale` so
  their row menus disable every item ("Waiting for the current results"). A selection made
  on the current result stays (cross-page within the same filters).
- **Pager:** `Pager compact` adds a top pager in the toolbar; `labels="time"` (Newer /
  Older, the default) only for a list sorted newest first, `labels="sequence"` (Previous /
  Next) for every other order. A page past the end (a shared old URL, the last row of the
  last page deleted) reads "No rows on this page · 135 total", and the list's empty state
  offers First page and Last page.
  `afterPageChange` scrolls the table into view. `sortOptions` gives phones a Sort select.
  `FilterChips multiple` takes a comma list; `FilterBar fieldsActive` counts only the sheet's
  filters, and the sheet's actions sit above its fields.
- **Row menus** (`RowMenu`, `row-menu.tsx`): a ghost `icon-sm` button with
  `MoreHorizontalIcon` (⋯; ☰ means navigation), labelled "Actions for <name>", in the row's
  last cell, always middle-aligned. It sits above the row link and never opens the row. In a
  page header next to other buttons it matches them: `size="icon"` `variant="outline"` (32px).
  `onSelect` may return a promise: the Undo toast shows only once it resolves, a failure
  shows "Couldn’t <label>". Right-click and Shift+F10 on the row open it too
  (`rowMenuOpeners`). Destructive items last.
- **A menu of one is not a menu:** with a single item, `RowMenu` renders that action as a
  button (labelled in a page header, an icon button named by the item in a row), so no "⋯"
  hides one choice. A row opened by right-click or Shift+F10 (controlled `open`) keeps its
  menu. The destructive group's separator shows only when other items are above it.
- **Row menu, more:** a `hint` says why an item is disabled ("Down: nothing to drain");
  `destructive: "dialog"` when the item opens a confirm instead of undoing.

### Overlays

Showcase: `/components/overlays`.

- Dialog, Sheet, Popover, Tooltip, DropdownMenu: shadcn on Base UI; shadow only on these.
  A dialog's footer is sticky at the bottom of a long body; Cancel (outline) left of the
  primary.
- **`ConfirmDialog`** (`confirm-dialog.tsx`): every destructive action. Safe to render
  inside a `<form>`: its submit never reaches the form around it (React events cross
  portals). `typeToConfirm` asks
  for the resource name when the blast radius is large ("Type this to confirm:" on its
  own line; the name as a mono block in the input's font size and padding, with a
  `CopyButton` at its end; a 6px gap; then the input). Its copy is frozen while it closes;
  a long description scrolls in a `FadeScroll`. The box never outgrows the viewport: on a
  short screen (a landscape phone, a software keyboard) the title, description and typed
  confirmation scroll as one middle part, and the error and the buttons stay below it.
- Popovers are `p-3 text-sm`; lists inside use `table-dense`; a popover that holds a list has
  an accessible name.
- **Confirming, more:** the typed phrase matches ignoring case and spaces at the ends, and a
  mismatch says why. A failed confirm keeps the dialog open with the server's message (bulk
  and single alike). `returnFocus` names where focus goes when the opener is gone. Footer
  buttons are 40px on touch screens.
- **Tooltips** are for full names, keys and definitions only; never the only place an action
  or a state lives.

### Feedback

Showcase: `/components/feedback`, `/patterns/data`.

- **Toasts** (`components/ui/toast.tsx`; `Toaster` in `app/layout.tsx`): `rounded-xl`, tone
  icon; the title in the past tense ("Node drained"), the object in the description; no links
  in toast text. A toast belongs to the page it was raised on: the second page change closes
  it (`toastsOnPageChange`, called by the shell). **`toastUndo`** (`undo-toast.ts`): the Undo
  action button, 6 s. Toasts take `shadow-toast` (a tight shadow), not `shadow-popup`: they
  linger over the page, and a popover's 40px shadow darkened a band of the table under them.
  A collapsed stack shows only the front toast (the ones behind would
  peek out as empty slabs over the page); hovering expands it. Copying is never a toast:
  `CopyButton` turns into a check.
- `Alert` (`rounded-xl`; destructive uses the danger tone) for a notice that stays.
- **`Freshness`** (`freshness.tsx`): how old the data on screen is, in UTC, with a refresh
  `icon-sm` button that spins while refreshing. Goes in `PageHeader status`. It re-renders
  every second only in the first minute, then when the label changes; a hidden tab doesn't
  tick. Nothing in it depends on the clock until hydration (the server render and the first
  client render agree), so a seed without a read time never mismatches.
- **`JobProgress`** + `useJob` (`job-progress.tsx`, `lib/job.ts`): work that can outlast a
  proxy timeout is started with a `202 {job}` and followed by polling; the endpoint and
  fetcher are parameters. A page resumes a running job from its data (`resume`). A failed
  poll is never a failed job: it reads "status unknown, reconnecting…" with Check again and
  backs off; only the backend settles a job (done, failed, cancelled; a 404 is lost).
  `cancel` adds Stop behind a ConfirmDialog. After Start, focus goes to the status line.
- **`StatusChip`** and **`NotificationsBell`** (`status-chip.tsx`,
  `notifications-bell.tsx`): top-bar widgets (a sync state with a detail popover; an unread
  list whose read state the caller owns). Header popovers are 24rem wide.
- **Bell rows** may carry a `body` line; `markUnread={false}` when the backend only marks
  read. Marking read shows at once and rolls back on failure.

### Data display

Showcase: `/components/data-display`.

- **`Stat` / `StatGrid`** (`stat.tsx`): label `text-xs muted`, value `text-2xl`, hint
  `text-xs`; `href` makes the whole cell a link. 2 columns on phones, one row from `sm`.
- **Definition lists** (`Definition` / `DefinitionList`, `definition.tsx`; `Facts` in
  `facts.tsx` uses it): one label → value shape. Label `text-xs leading-4 muted`, a 4px gap,
  value `text-sm` on a 24px line (`min-h-6 leading-6`), so text, a chip or a badge fill the
  same box. Columns of equal width, `gap-x-6 gap-y-4`. Class constants `DEFINITION`,
  `DEFINITION_LABEL`, `DEFINITION_VALUE` for hand-built `<dl>`s. `Facts` is the strip under a
  detail page's header.
- **`KeyValueGrid`** (`key-value-grid.tsx`): any flat record (a config, kwargs) with `order`
  and `labels`; arrays render through `OverflowList`.
- **`Meter`** (`meter.tsx`), **`Delta`** (`delta.tsx`): a share of a limit; a change against
  a median.
- **`Time` / `RelativeTime`** (`time.tsx`): always day + clock (`3 Nov 09:05`, UTC),
  `whitespace-nowrap`; relative times reserve their width until the clock is known.
- **`OperatorName`** (`operator-name.tsx`), **`OperatorBadge`** (`operator.tsx`): who did
  something; who is using the panel (§15).
- **`ErrorBlock`** (`states.tsx`): raw output (a stack, a log tail) in mono.

### Lists

Showcase: `/components/lists`.

- **`OverflowList`** (`overflow-list.tsx`): every list of chips or badges. Items wrap to at
  most 2 lines (`lines={1}` in a table row), then one outline `xs` "+N more" button whose
  popover lists all items (with a search box past 20). `max` adds a hard cap (never a "+1
  more"). It measures a hidden copy, so nothing flickers. With one item that doesn't fit, the
  chip truncates beside "+N more"; when that chip would be under 96px it shows one outline
  `xs` summary button "N <noun>" instead.
- **`CappedList`** / `useCapped` / `ShowAllButton` / **`FadeScroll`** (`capped-list.tsx`): §5
  Scale.
- **`Disclosure`** (`disclosure.tsx`): §2; its `meta` is muted `text-xs`.

### Layout

Showcase: `/components/data-display` (layout), `/patterns/detail-page`.

- **`MainAside`, `CardGrid`, `STICKY_TOP`** (`layout.tsx`): §5 One scroller per band and
  Side by side.

### Charts

Showcase: `/components/charts`, `/patterns/dashboard`.

- **`TimeSeries`** (`time-series.tsx`, shadcn chart on Recharts 3): one metric over time.
  The value line `--chart-value` 2px, context lines muted; horizontal grid only; a fixed
  height per use, and its skeleton matches. The x axis is numeric time (epoch ms): samples
  sit where their time is, so an irregular series shows its gaps. Ticks come from
  `timeTicks` (shared with `ThresholdChart`), placed by time, not by samples: evenly spaced
  round UTC times, minutes or hours with the day at midnight up to about two days, else days,
  as many as the measured width fits; a range with no round time inside gets one mid-range.
- **`ThresholdChart`** (`threshold-chart.tsx`, `lib/thresholds.ts`): a value against up to
  four limits, bands shaded with tone `-bg`, a baseline dashed `muted-foreground`; points
  that open something are real SVG links (24px hit circle, ring on focus, `aria-label`). A
  limit known at one point only is a horizontal reference line.
- **`BarStrip` / `BarLegend`** (`bar-strip.tsx`): recent outcomes as a strip (`noun` names
  them). **`BarList`** (`bar-list.tsx`): shares by category, at most a handful of bars. It sizes by
  its own width (a container query): the bar goes under label and value below 28rem, else
  label · bar · value on a shared subgrid; it works down to 260px.
- **BarStrip, more:** a missing value that failed is a full-height pale danger bar; the strip
  is one Tab stop (a radio group), ←/→ move, and a readout line shows the selected bar's
  label (no hover-only `title`).
- **`DayStrip`** (`day-strip.tsx`), **`WeekGrid` / `DayPicker`** (`week-grid.tsx`),
  **`DayTimeline`** (`day-timeline.tsx`, `lib/schedule.ts`: a 5-field UTC cron parser): when
  things ran or will run. DayTimeline thins its hour labels to the measured axis width. Cells
  and marks are graphic links; labels `text-xs tabular-nums
muted`; the grid scrolls inside its own container on phones.
- `DayStrip`'s summary counts what it draws: days in the period, one entry per day (the
  worst, when the data repeats a day).
- `TimeSeries`, `ThresholdChart` and `WeekGrid` carry a text summary for screen readers;
  the strips and bar lists label every bar. Legends use the same variables as the lines; one
  metric per chart.

### States

Showcase: `/patterns/states`. The components are in `states.tsx`, one per role (§14).

### Data and logic

Showcase: `/patterns/data`, `/patterns/access`.

- **`lib/api.ts`:** `request` (browser → same-origin `/api`; `timeoutMs` per call, default
  60 s, a timeout is a 408 `ApiError`), `ApiError` (with the raw `detail`), `fieldErrors`,
  `formatDetail`, `segment`, `query`, the `Fetcher` type. A panel builds one typed surface,
  `createApi(fetcher)`, and gets `api = createApi(request)` for client code and
  `serverApi = createApi(backend)` for Server Components.
- **`lib/server-api.ts`:** `backend()` for Server Components, same env as the proxy.
- **`app/api/[...path]/route.ts`:** forwards `/api/*` to `BACKEND_URL` (runtime env), adding
  `BACKEND_TOKEN` if set. It never leaks `BACKEND_URL`: a trailing slash is dropped, a backend
  `Location` is rewritten to the public `/api/...` path, `.`/`..` segments are refused.
- **`app/healthz/route.ts`:** the container's health check; never calls the backend.
- **Server first, then live:** a page renders its first data on the server, then a client
  view takes over with `useLive` / `usePoll` (`hooks/`): abortable, key-aware polling that
  keeps the data on screen while refetching; `requestedAt` says when the data on screen was
  asked for, so a local edit is kept until a poll sent after it lands. A hidden tab doesn't
  poll; failures in a row back off (2, 4, then at most 8 intervals), so a dead backend isn't
  hammered; a success, `reload` or a new `key` starts the count over. The server page seeds with `withReadTime` (`initial` + `initialAt`): a seed read
  just now skips the first client read, an older one (browser back/forward) is read again at
  once and shown with its own age, never as fresh.
- **Writes without an answer:** a write that ends in no connection, a timeout or the
  proxy's 504 may have been done; so may one whose success status came with a body that
  broke off or isn't JSON (the error carries the 2xx). It reads `OUTCOME_UNKNOWN` ("reload and check"), never
  "retry", and `ConfirmDialog` won't send it again from the same dialog.
- **Weight:** a library one screen needs (an editor, a calendar, a chart, a palette) loads on
  demand (`next/dynamic` or `import()` on intent), never in the shared bundle, and with its
  final size reserved so nothing moves when it arrives. No package for one helper; no
  `components/ui` file nothing uses.
- `hooks/use-mobile.ts` (a `useSyncExternalStore` breakpoint).

## 8. Icons

Showcase: `/foundations/icons`.

- **Every panel has one icon**, its mark in the sidebar header (and the only thing left in the
  icon rail), set in `kit.config.ts icon`. Two panels never share one.
- **Lucide first** (`lucide-react`). Only when lucide has nothing that fits, use the kit's
  extra sets in `assets/icons`: `tabler`, `tabler-filled`, `phosphor`, `phosphor-fill` (about
  9,300 icons, MIT), normalised to one format and to lucide's stroke weight.
  - `bin/icon search <words>` (run from the kit) finds one.
  - `bin/icon add <set>/<name>` (run in the panel) writes
    `components/icons/<name>-icon.tsx`, a component with lucide's props. Its shapes are
    real elements (lucide's `[tag, attrs]` form), never an HTML string, so it also draws
    the tab icon, which is rendered without a DOM (`lib/brand-mark.tsx`). Regenerate it,
    don't edit it.
- Stroke sets for the mark; filled only when the stroke version doesn't read on the tile.
  Never paste SVGs from elsewhere, and no emoji. A new set goes through
  `bin/normalize-icons.py`.
- Taken marks: the kit's showcase `lucide/panels-top-left`, the demo
  `tabler/topology-star-3`. A new panel records its own in its `DESIGN.md`.
- **Sizes:** `size-4` in controls (default), `size-3.5` in `sm` buttons, `size-3` in badges,
  chips and `xs` buttons.
- **In-UI meanings:** `ArrowRightIcon` (EntityChip), `ChevronRightIcon` (disclosure, pagers;
  never at a row's end), `ArrowLeftIcon` (back), `MoreHorizontalIcon` (row menus),
  `ExternalLinkIcon` (another site), `RotateCcwIcon` (reset to the default). Icon + text is
  always `items-center`, never `items-baseline`.
- **Favicon = the mark.** `app/icon.tsx` (64px) and `app/apple-icon.tsx` (180px, square) draw
  `kit.config.ts icon` on the sidebar's amber tile (`lib/brand-mark.tsx`), with the glyph
  larger than in the sidebar (72% of the tile) so it reads in a tab. No `favicon.ico`
  (new-panel removes the scaffolder's). They are served without `Cross-Origin-Resource-Policy`
  (`next.config.ts`) and outside the proxy, so a browser fetching them outside the page
  doesn't drop them.

## 9. Motion

Showcase: `/foundations/motion`.

- One entrance: `animate-page-in` (160 ms, opacity only) on the page column; nothing
  translates, nothing else animates on load.
- **No page transitions in the kit.** A panel may add its own (React `<ViewTransition>` around
  its pages, CSS in `app/panel.css`). What the kit gives it: every
  overlay's portal sits in `<ViewTransition default="none">` (inert otherwise), so React
  doesn't name an overlay as part of the page. What the panel must do:
  give overlays a layer of their own (`view-transition-name: match-element`) and clear a
  closing backdrop's copied `backdrop-filter`; open dialogs with a plain update after any
  running switch (Base UI mounts the popup a frame after the snapshot); raise toasts after
  a switch (their `flushSync` cancels it); never switch through a loading skeleton.
- **No pressed effect:** a button doesn't move, shrink or flash when pressed. Hover and focus
  are the feedback; the action's result is the rest.
- Allowed: open/close of dialogs, popovers and collapsibles (≤ 200 ms); `transition-colors`
  on hover (150 ms); the refresh spinner; busy badges; a chevron rotating 90° on disclosure.
- **No flicker:** a refetch keeps the previous data on screen (`useLive` / `usePoll`,
  `aria-busy` on the table); never swap a filled list for a skeleton. Reserve space for
  anything that appears later (bars, notices, counts): fixed heights or `min-h`, not
  conditional mounts that push content.
- `prefers-reduced-motion` cuts every animation and transition (kit.css).

## 10. Alignment

Showcase: `/foundations/layout`.

### Anchors

- **No magic nudges.** No `mt-px`, `pt-0.5`, `pb-[9px]`, `translate-y-[1px]`, `top-[1px]` to
  make something look centred. Position comes from the container: equal padding on all sides,
  `items-center` on a line, a shared line height.
- **The line is 24px** (the chip height). In a row, every line of mixed content (mono name +
  tag + badge, a badge alone, icon + text) is a `cell-line` (kit.css: flex, `min-h-6`,
  `items-center`, `gap-1.5`). Then a 16px mono name, a 20px badge and a 24px chip share the
  row's centre line.
- **Middle-aligned rows** (default): `--row-pad-y` around the line, half a pixel higher than
  even (`--row-pad-top` / `--row-pad-bottom`: the collapsed 1px rule shares the cell's bottom
  edge), so the line centres in the visible 43px. **Optical centring:** the cell is trimmed
  to its x-height and baseline (`text-box: trim-both ex alphabetic`), so lowercase letters
  and digits, not the font box with its descender room, sit on the centre; its inline boxes
  are then `vertical-align: middle`, centred on the letters. Firefox (no `text-box`) keeps
  the font-box centring, ~1.7px lower. **Top-aligned (multiline)
  rows** (`ListTable multiline`): cells are `leading-6`, so every cell's first line is the
  24px line; second lines are `text-xs`. Don't set `leading-*` on inline `text-xs` spans in a
  cell.
- Inline-flex / inline-block boxes straight in a cell are `vertical-align: top` (kit.css),
  so a 24px chip never grows a 20px line by a pixel; `middle` where the cell is trimmed.
- A cell that holds a row menu is always middle-aligned, also in multiline rows.
- Text + text of different sizes in one run (a name + `#id`) aligns on the **baseline**;
  text + icon / badge / chip on the **centre**.
- `PageHeader` h1 and `Section` h2 are `leading-8`, and their action boxes `min-h-8`, so an
  `sm` button beside a title shares its centre line.
- **Measure, don't eyeball:** the `getBoundingClientRect()` centre of each badge, button and
  chip against the visible row's centre must be within 0.5px, and the letters' x-height
  centre within 1px (`e2e/row-centring.spec.ts`).

### Lines and columns

- Siblings in a row share a height (chips `h-6`, controls `h-8`/`h-7`), so rows never wobble.
- Tables: numbers right-aligned and `tabular-nums`; the header aligned like its cells (a sort
  button's text, not its padded box; on end-aligned columns the icon sits left of the label);
  the first column's text lines up with the page header's left edge (`pl-4`).
- Section headers: title left, actions right, `items-start`.

## 11. Responsive

Check every screen at 375, 768 and 1280 (and 1536 / 1920 for no empty right half).

- **Never a horizontal page scroll.** Only a table, a code block, the week grid or a segmented
  strip may scroll sideways, inside its own container.
- `ListTable` with `mobileRow` → below `sm` (or `lg`) a list of two-line rows (whole-row
  links); without it, the table hides low-value columns (`hidden md:table-cell`) and scrolls
  in its surface.
- Page header actions wrap under the title; filter bars move into the "Filters" sheet below
  `md`; `MainAside` stacks below `lg`, sticky asides only from `lg`.
- The sidebar is a sheet below `md`; the command palette button is icon-only on phones.
- Tap targets ≥ 28px (`icon-sm`); chips 24px with 4px gaps. Controls are
  `touch-action: manipulation` and the tap highlight is off (kit.css): every control draws
  its own pressed and focus state.

## 12. Accessibility

Checked by `e2e/a11y.spec.ts` (Playwright + axe, every docs and demo route, desktop and a
phone, reduced motion).

- **Focus never falls to the page:** an action that removes or disables its own trigger moves
  focus somewhere defined: the first invalid field, else the save bar's status
  (`focusFormBarStatus`), the table (`tableHome`), or the job's status line. Busy controls
  use `aria-disabled`, so they keep focus. Toasts: F6 reaches the newest one's action, and a
  toast stays open while focused.
- Every interactive element is keyboard reachable, has the kit focus ring
  (`focus-visible:ring-3 ring-ring/50`; inset on row links and segmented items) and an
  accessible name (row links "Open X", icon buttons labelled).
- States carry an icon and a word, never colour alone. Graphic marks have a tooltip and an
  `aria-label`. Charts carry a text summary
  (§7 Charts).
- Rows that open are a tab stop each; ↑/↓ move between rows, Enter opens.
- Select/Combobox triggers are labelled with `aria-labelledby` (§6 Dropdowns). Live regions
  (`aria-live="polite"`) for save state and previews.
- `AppShell` renders a skip link to `#main`; a 404's title is its `h1`.
- Identifiers are `translate="no"`: the product name, mono titles and chip names, cron,
  raw output, code and the type-to-confirm name, so page translation never garbles them.
- A control that disables itself while busy keeps its focus (`focusableWhenDisabled`, as
  `Freshness`'s refresh); a busy submit is `aria-busy` with a hidden spinner.
- Text contrast is AA in both themes (the axe run found and fixed the overrides in
  Appendix A).

## 13. Voice and copy

Showcase: `/patterns/copy`.

- **One verb per operation**, from the menu item through the dialog to the toast: "Delete
  node" → "Delete node" → "Node deleted".
- **No ellipsis on labels:** a button or menu item never ends in "…", whether or not a dialog
  follows. "…" is for work in progress ("Saving…", "Searching…") and input placeholders. Toast titles
  are the past tense ("Drain started", "Node resumed"); the object goes in the description.
- **Hints never show a sample entry.** A placeholder, field hint, label suffix or dialog
  input says briefly what belongs in the field and why: no real or made-up names, codes,
  ids, domains or times.
  - Free text: one short instruction ("What this node is for").
  - Names and slugs: the format ("Lowercase letters, digits and -").
  - Search fields: what is matched, the same words as the label ("Part of a name or
    address"). Pick-list search boxes: "Part of a name".
  - Pickers: "Pick a region"; filters with nothing picked: "Any state".
  - Optional free text with no visible label: the marker goes at the end ("Why, for the audit
    log (optional)").
- A panel's entity nouns keep the capital it chose in every UI string (buttons, dialog
  titles, counts, Back labels); `NoMatches` capitalises the noun itself.
- **Copy never names a frequency it doesn't control:** say "every poll", not "every
  minute", when the interval is a setting.
- Docs, syntax panels and seed data are documentation, not hints: their examples stay.

## 14. States

Showcase: `/patterns/states`, the demo's `loading.tsx` / `error.tsx` / `not-found.tsx`.

Every screen designs all of these, with one component per role (`components/kit/states.tsx`):

| State                      | Use                                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| first load                 | `PageSkeleton` with the screen's parts (`back`, `actions`, `filters`, `stats`, `rows`, `variant`), or the table's `loading` rows |
| refreshing                 | keep the data, spin `Freshness`, `aria-busy` on the table                                                                        |
| a pane loading later       | `LoadingState`                                                                                                                   |
| nothing exists yet         | `EmptyState` (icon, one sentence, the next action as a Button or LinkButton)                                                     |
| filters exclude everything | `NoMatches what="nodes"` in the table's empty row (one line; the bar's Clear is the action)                                      |
| a request failed           | `ErrorState` with the server's message (or `error={caught}`, described by `describeError`) and `onRetry`, above any stale data   |
| raw output                 | `ErrorBlock`                                                                                                                     |

- Skeletons have the final element's exact height (row `h-6`, input/button `h-8`, chart the
  chart's height), so nothing moves when data lands.
- **A loading animation plays at least 500ms** once it is on screen (`MIN_LOADING_MS`,
  `lib/min-duration.ts`): an answer that comes sooner waits out the rest before it replaces
  the skeleton or spinner, so nothing blinks on and off. `usePoll` does this for every
  skeleton and refresh indicator (counted from when the indicator appeared: a refresh shows
  nothing for 150ms, and an answer within that waits for nothing); a spinner driven by a
  `busy` or `loading` prop goes through `useMinDuration(flag)`; an async action that ends in
  a transition (ConfirmDialog closing, a bulk action) awaits `waitOutMinimum(startedAt)`
  first. Route `loading.tsx` fallbacks are React Suspense's and aren't held.
- A panel's route group has `loading.tsx`, `error.tsx` and `not-found.tsx` built from these
  (`bin/new-panel` writes all three); a 404 page's title is the `h1` (`titleAs="h1"`) and its
  breadcrumb ends in `NotFoundCrumb`.

- **error.tsx** shows `ErrorState error={error} reference={digest}`; Retry is
  `router.refresh()` + `reset()` in one transition, so it refetches. Never show a framework's
  message: an unreachable or failing backend reads "Couldn't get data from the backend. The
  panel is fine: retry, or check the backend."
- **A failed refresh is said:** `Freshness error` reads "update failed · 2m old" (or
  "unavailable" before any data). During an outage a list hides its empty state and counts.
- **Links a polled page renders many of prefetch on intent** (`IntentLink`; RowLink,
  EntityChip and the sidebar already do), not on sight.

## 15. Access

Showcase: `/patterns/access`.

- **No login in the panel.** A panel for people sits behind an mTLS proxy that checks the
  client certificate before any request reaches the app. No sign-in page, no session, no
  sign-out; a backend 401 is an ordinary error.
- **The identity header:** a panel that needs to know who is using it reads the verified
  identity with `getOperator()` (`lib/operator.ts`) from the header named by
  `kit.config.ts operatorHeader` (default `X-mTLS-Username`, the header the open-source
  `mtls` gateway sends, along with `X-mTLS-Groups`). The proxy sets it on every request and
  drops any copy the client sent.
- **Content-Security-Policy with a nonce** (`lib/csp.ts`, set by `proxy.ts`): scripts run
  only with the request's nonce (`'strict-dynamic'`), so injected script never runs; the root
  layout passes the nonce to next-themes. Styles keep `'unsafe-inline'` (style attributes).
  Every page renders per request; panels already do.
- **The proxy proves itself:** it also sends `X-Proxy-Secret: <PROXY_SECRET>`, and the panel
  (`lib/proxy-trust.ts`) checks it for pages (`proxy.ts`), `/api` and every server-side
  `backend()` read, so a local process or another container that reaches the port directly
  can't pose as an operator or read panel data. `PROXY_SECRET` lives in the env_file and is
  **required in production**: without it every request but `/healthz` gets 503. Development
  (`next dev`) trusts everything; `KIT_DEMO_MODE=1` does the same in production and is for
  demos only. An identity with a comma (a client copy the proxy appended to) is refused. In
  Caddy with the `mtls` plugin: `mtls` in the site (it sets `X-mTLS-Username`) and
  `reverse_proxy … { header_up X-Proxy-Secret {env.PANEL_PROXY_SECRET} }`.
- **No cross-site writes:** `/api` refuses a non-GET/HEAD request unless `Sec-Fetch-Site` is
  `same-origin` (or, without it, `Origin` matches the host). The client certificate travels
  with cross-site requests like a cookie, so this is the CSRF guard.
- Show it with `OperatorBadge` in the sidebar foot; locally there is no header and the badge
  is left out.
- `next.config.ts` sends strict headers (CSP `default-src 'self'`, no framing, no referrer,
  `same-origin` COOP/CORP).

## Appendix A: Local overrides to `components/ui`

The kit's `components/ui/*` are shadcn's files with these edits. They travel to every panel
as kit files (`kit.manifest.json`); if you re-add a component from the registry, re-apply its
edit here or the kit's tests fail.

- **`Table`:** the header, footer and a row with its menu open use `bg-table-tint` (opaque,
  kit.css), not the translucent `bg-muted/50`, which rendered a shade apart in cells with
  buttons.
- **Portals out of page transitions:** every overlay's portal (`dialog`, `alert-dialog`,
  `sheet`, `popover`, `dropdown-menu`, `select`, `combobox`, `tooltip`, `toast`) is wrapped
  in `<ViewTransition default="none">`, so React doesn't name it as part of the page of a
  panel that adds page transitions (§9). Inert otherwise.
- **No underlined text:** `Button` and `Badge` have no `link` variant; `alert`,
  `alert-dialog`, `dialog`, `empty` and `field` lost their `[&_a]:underline`
  rules (kit.css also removes text-decoration from every `a`). `Breadcrumb`'s page is a plain
  label (no `role="link"`).
- **Menus and lists:** every menu and list row (select, dropdown, combobox, command) is
  `min-h-8 rounded-md px-2 py-1.5`; group labels `px-2 py-1.5 text-xs text-muted-foreground`.
- **`Select`:** `alignItemWithTrigger={false}` and `p-1`, so the popup opens below the trigger
  at its width; at most 20rem tall, `overscroll-contain`.
- **`Combobox`:** `groupRef` on `ComboboxInput` (to anchor the popup to the whole field), the
  chevron is out of the Tab order with a name, the popup is exactly the field's width, a thin
  scrollbar, chips `rounded-md`; the icon-only Clear and chip Remove buttons are named
  ("Clear", "Remove").
- **`Button`:** no pressed translate (§9). Destructive text `text-danger-fg` (4.5:1 on its tint); disabled primary and
  destructive are `bg-muted text-muted-foreground`; the primary's focus ring is an offset
  foreground ring; ghost and outline keep their hover colour while open (`aria-expanded`) in
  both themes; `sm` text is `text-sm`; transitions are colour-only.
- **`Badge`:** sized by `--pill-*` (§6 Badges); destructive text `text-danger-fg`;
  transitions list their properties (no `transition-all`).
- **`Alert`:** `rounded-xl px-4 py-3`; destructive uses the danger tone.
- **`Card`:** `data-badge-size="regular"`; `CardTitle` renders an `h2` (`as` changes the
  level).
- **`Checkbox`:** a dash when `indeterminate` (a table's page checkbox); a stronger border.
- **`AlertDialog`:** the popup is bounded to the viewport (`max-h-[calc(100dvh-2rem)]`) and
  scrolls on its own (`overflow-y-auto`, `overscroll-contain`), so its actions are never off
  a short screen; `ConfirmDialog` lays it out as a column with only the middle scrolling.
- **`Dialog`:** `max-h` with its own scroll (`overscroll-contain`), a sticky opaque footer,
  `data-badge-size="regular"`. **`Sheet`:** the same badge size; the closing overlay doesn't
  catch clicks.
- **`Popover`:** `p-3 gap-2`, and it passes `collisionPadding` through.
- **`Sidebar`:** `SidebarMenu` has `gap-0.5`, so the active and hovered items never merge;
  `SidebarMenuButton` is always `font-medium` (selection changes only the background);
  `SidebarRail` transitions list their properties.
- **`Slider`:** a single `value` (or `defaultValue`) renders one thumb; `[min, max]` only
  without one.
- **`Spinner`:** its name is "Loading…"; inside a control or a live region the kit passes
  `aria-hidden`, so it is never read twice.
- **`Switch`:** focus ring as every other control; transitions list their properties. The
  default is **44×24 px** (a 20px thumb), a real target. `size="sm"` is shadcn's old 32×18
  default, for dense rows only; shadcn's 24×14 `sm` is gone.
- **`Select`, `InputGroup`, `Combobox` chips:** text `text-base md:text-sm` (§4, form
  controls on phones).
- **`Field`:** `FieldLegend`'s `legend` variant is the Section title (`text-base font-semibold
leading-6`, `mb-4`).
- **`Chart`:** `ChartStyle` builds a `<style>` from the config as a string, so it keeps only
  series keys matching `[A-Za-z0-9_-]` and colours without `;{}<>`; the chart id is reduced
  to the same characters. Series keys can come from data (one per node).
- **`SidebarRail`:** not used by the shell (see §5); its resize cursor is removed too.
- **`FadeScroll contain`** (popups) hides its scrollbar: the fade marks overflow.
- **`Sidebar`:** the group label, hidden in the icon rail, is `pointer-events-none` there. It
  slides 32px up over the last item of the group above, and swallowed its lower half.
- **`Table`:** a table wider than its frame scrolls inside it as a named, focusable region
  with an edge fade; `TableRow` has no default hover; `TableCell` height comes from `--row-h`
  (`table-dense` 36px) with derived padding; `TableHead` is `h-9 text-xs font-medium
text-muted-foreground`; the header row's bottom rule is balanced by `pt-[0.5px]` on its cells, so labels sit
  on their centre line and the fill starts at the surface's top edge.
- **`Tabs`:** always the segmented track; `variant="line"` is a deprecated alias;
  `TabsContent` shows a focus ring.
- **`Textarea`:** grows to `max-h-72`, then scrolls.
- **`Toast`:** `rounded-xl` with tone-coloured icons; `toastsOnPageChange` closes a toast on
  the second page change. Collapsed, only the front toast is visible (`opacity` from
  `--toast-index`), and toasts take `shadow-toast`.
- **Removed:** `native-select.tsx` (native selects are banned), and the files no kit code
  used: accordion, aspect-ratio, attachment, avatar, bubble, carousel, context-menu,
  direction, drawer, hover-card, input-otp, item, marker, menubar, message,
  message-scroller, navigation-menu, pagination, questionnaire, radio-group, resizable,
  scroll-area, toggle and toggle-group. `bin/new-panel` deletes them from a fresh project
  (the manifest's `remove`); `npx shadcn@4.23.0 add <name>` brings one back, with its
  rules here re-applied.
- **Tokens:** light `--muted-foreground` is `oklch(0.54 0 0)` (the preset's 0.556 was 4.3:1
  on `bg-muted`), in `app/globals.css`.
- `hooks/use-mobile.ts` uses `useSyncExternalStore`.

- **Popups** (`popover`, `dropdown-menu`, `select`, `combobox`, `dialog`, `alert-dialog`, `sheet`): `shadow-popup` (kit.css
  `--popup-shadow`, deeper in dark mode) instead of shadcn's `shadow-md`/`shadow-lg`.
- **Footer bands** (`alert-dialog`, `card`): opaque `bg-popover-tint` / `bg-table-tint`
  (kit.css) instead of `bg-muted/50`. A translucent band is blended per GPU raster tile and
  rounded 1/255 apart, so wide footers showed a 256px vertical stripe. Never put a
  translucent fill on a large surface over an opaque one: mix it into a token.
- **`Calendar`:** `CalendarDayButton` attaches its ref, so focus follows the arrow keys.
- **`Select`:** a wrapper that holds the open state; a letter, ↓, Space or Enter on a closed
  trigger opens the popup instead of changing the value unseen.
- **`Toast`:** F6 lands on the frontmost toast's action (not the bare viewport), with a
  visible hint on fine pointers and `aria-keyshortcuts`.

## Appendix B: Enforced rules

What guards each rule. A failure names the file and line; fix the code, not the check.

| Check                                          | Where                                      | Guards                                                                                                                                                                                                      |
| ---------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| bare `<Link>` outside a `render` prop          | `eslint.config.mjs` `no-restricted-syntax` | §2 No clickable text (`entity-chip`, `link-button`, `row-link` and `components/ui/**` are exempt)                                                                                                           |
| `<a href>` outside a `render` prop             | `eslint.config.mjs`                        | §2 No clickable text                                                                                                                                                                                        |
| `underline` / `hover:underline` in a className | `eslint.config.mjs`                        | §2 No clickable text                                                                                                                                                                                        |
| `onClick` on span / div / td / p / li          | `eslint.config.mjs`                        | §2: actions are Buttons                                                                                                                                                                                     |
| `<select>`, `<datalist>`                       | `eslint.config.mjs`                        | §6 Dropdowns                                                                                                                                                                                                |
| `type="date                                    | time                                       | datetime-local                                                                                                                                                                                              | month | week | color"` | `eslint.config.mjs` | §6 Dropdowns |
| one dropdown family                            | `tests/design-rules.test.tsx`              | §6 Dropdowns, also `NativeSelect` and in `.css`                                                                                                                                                             |
| the wheel is never swallowed                   | `tests/design-rules.test.tsx`              | §5 One scroller per band (`overscroll-*` only in `FadeScroll contain`, kit.css and ui popups)                                                                                                               |
| no asymmetric cell padding                     | `tests/design-rules.test.tsx`              | §10 Anchors (`pb-[9px]`, two-value `padding-block`)                                                                                                                                                         |
| hints are generic                              | `tests/design-rules.test.tsx`              | §13 (no "e.g.", domains, times, snake_case or ids in a `placeholder`)                                                                                                                                       |
| no host coupling in kit code                   | `tests/design-rules.test.tsx`              | the kit stays product-neutral (names and headers come from `kit.config.ts`)                                                                                                                                 |
| badge size from the place                      | `tests/design-rules.test.tsx`              | §6 Badges                                                                                                                                                                                                   |
| CappedList never folds one row                 | `tests/design-rules.test.tsx`              | §5 Scale                                                                                                                                                                                                    |
| one tab style                                  | `tests/design-rules.test.tsx`              | §7 Tabs                                                                                                                                                                                                     |
| rows that open                                 | `tests/row-link.test.tsx`                  | §2 Rows that open: one named stretched link, Enter, ↓, inner links keep their click, no hover without a link, `Stat href`                                                                                   |
| showcase coverage                              | `tests/showcase-coverage.test.ts`          | every kit module has an example on a page, every nav link has a page, the axe spec visits every route, no source vocabulary, only `#main` scrolls, every `DesignRef` names a heading here                   |
| the manifest and the version                   | `tests/kit-manifest.test.ts`               | `kit.manifest.json` lists every kit file and template, installs every package a kit file imports at the kit's version; `KIT_VERSION` = package.json = the newest CHANGELOG entry; `CLAUDE.md` = `AGENTS.md` |
| the update model                               | `tests/kit-sync.test.ts`                   | `bin/kit-diff.mjs` and `bin/kit-sync.mjs` (docs/kit-sync.md)                                                                                                                                                |
| contrast, names, roles                         | `e2e/a11y.spec.ts` (axe)                   | §12, on every docs and demo route; also that a `#hash` keeps the top bar in place                                                                                                                           |

The eslint config, `tests/design-rules.test.tsx`, `tests/row-link.test.tsx` and
`tests/setup.ts` are kit files: every panel runs them on its own code.
