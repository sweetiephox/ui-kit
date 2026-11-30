# Design: <name>

**This panel follows the kit (ui-kit) at the version in `.kit/lock.json` (made at
<KIT_VERSION>). The kit's `DESIGN.md` is authoritative; nothing here overrides it.** This
file only adds what is specific to <name>, in the kit's section order. A section with nothing
to add stays out.

## 1. Direction

<!-- One paragraph: what an operator comes to this panel to see or do, and what must be
     readable at a glance. -->

## 3. Tokens: statuses

The panel's state words, each mapped to a kit tone once (`lib/statuses.ts`,
`defineStatuses`):

| State | Tone | Label |
| ----- | ---- | ----- |
|       |      |       |

## 5. Layout: screens

| Route | Screen   | Built from (kit pattern) |
| ----- | -------- | ------------------------ |
| `/`   | Overview | `/patterns/dashboard`    |

## 7. Components: entities and panel components

- Entity kinds (`defineEntities`): <!-- kind → icon, href -->
- Panel components in `components/<name>/`: <!-- name: when to use it -->

## 8. Icons

- Mark: <!-- lucide/<name> or <set>/<name> via bin/icon -->
- Nav: <!-- section → icon -->

## 13. Voice and copy

- Entity nouns as the UI spells them: <!-- e.g. capitalised or not -->
