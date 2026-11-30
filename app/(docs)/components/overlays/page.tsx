import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { CommandPaletteExample } from "@/components/examples/command-palette"
import { DialogsExample } from "@/components/examples/dialogs"
import { MenusExample } from "@/components/examples/menus"
import { RowMenuExample } from "@/components/examples/row-menu"

export const metadata: Metadata = { title: "Overlays" }

export default function OverlaysPage() {
  return (
    <DocPage
      title="Overlays"
      lead="Things that float above the page: confirm dialogs, sheets, menus, tooltips and the command palette. Each one is a portal with focus trapped inside and Esc to leave."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              Confirming something destructive or irreversible:{" "}
              <code>ConfirmDialog</code>.
            </>,
            <>
              Reading a record without leaving the list: a right-side{" "}
              <code>Sheet</code>.
            </>,
            <>
              A row’s or card’s actions: <code>RowMenu</code> (⋯).
            </>,
            <>
              Explaining an icon or a figure: <code>Tooltip</code>.
            </>,
            <>
              Jumping anywhere or running a page action by name: the command
              palette.
            </>,
          ]}
          avoid={[
            {
              when: "Create and edit forms.",
              instead: "a page of its own",
              href: "/patterns/create-edit",
            },
            {
              when: "The result of an action.",
              instead: "a toast",
              href: "/components/feedback#toasts",
            },
            {
              when: "The only copy of a fact.",
              instead: "text on the page",
              href: "/components/data-display#definition",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="dialogs"
        title="ConfirmDialog and Sheet"
        description={
          <>
            ConfirmDialog names the thing in the title, says what happens, and
            repeats the verb on the button. It stays open and busy until{" "}
            <code>onConfirm</code> resolves; if it throws, the server’s message
            shows inside and the dialog stays. <code>typeToConfirm</code> asks
            for the name before a delete that can’t be undone.{" "}
            <code>destructive={"{false}"}</code> for a review-and-save.
          </>
        }
      >
        <Example file="components/examples/dialogs.tsx">
          <DialogsExample />
        </Example>
      </DocSection>

      <DocSection
        id="menus"
        title="DropdownMenu and Tooltip"
        description="The ui primitives under RowMenu. Actions first, a separator, then the destructive one. No ellipsis on labels. Shortcuts sit right-aligned."
      >
        <Example file="components/examples/menus.tsx">
          <MenusExample />
        </Example>
      </DocSection>

      <DocSection
        id="row-menu"
        title="RowMenu"
        description={
          <>
            The ⋯ menu (☰ means navigation, never actions): a ghost{" "}
            <code>icon-sm</code> button named “Actions for …”. Items take an
            icon, a shortcut, an <code>href</code>; <code>destructive</code>{" "}
            items move after a separator, turn red and are followed by an Undo
            toast that restores exactly that record. <code>rowMenuOpeners</code>{" "}
            lets the row open it from right-click and Shift+F10.
          </>
        }
      >
        <Example file="components/examples/row-menu.tsx">
          <RowMenuExample />
        </Example>
      </DocSection>

      <DocSection
        id="command-palette"
        title="Command palette"
        description={
          <>
            <code>AppShell commandPalette</code> mounts it: the nav, recent
            pages from this tab, the theme, and the page’s own commands from{" "}
            <code>useCommands</code> while the page is mounted. Every word typed
            must appear in a label or its keywords. Commands run after the
            dialog closes, so one that opens a dialog keeps focus.
          </>
        }
      >
        <Example file="components/examples/command-palette.tsx">
          <CommandPaletteExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Busy",
              what: (
                <>
                  ConfirmDialog’s button spins and both buttons are disabled
                  until the request returns.
                </>
              ),
            },
            {
              state: "Error",
              what: (
                <>
                  The server’s words inside the dialog, above the buttons. Retry
                  or cancel without losing context.
                </>
              ),
            },
            {
              state: "Disabled item",
              what: (
                <>
                  A menu item that can’t run now is disabled, not hidden, so the
                  menu keeps its shape.
                </>
              ),
            },
            {
              state: "Closing",
              what: (
                <>
                  The dialog’s copy is frozen while it animates out, so the
                  title never flips to a fallback.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            [
              "Esc",
              "Closes the dialog, sheet, menu or palette and returns focus to what opened it.",
            ],
            [
              "↑ / ↓",
              "Move through menu items and palette rows; Enter runs one.",
            ],
            [
              "Shift+F10 / ContextMenu",
              <>
                Opens a row’s menu where the row uses{" "}
                <code>rowMenuOpeners</code>.
              </>,
            ],
            [
              "⌘+K / Ctrl+K",
              "Opens or closes the palette, even from inside an input.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One verb through the flow.",
              why: "“Delete node” → “Delete node” → “Node deleted”: one verb, no ellipsis.",
            },
            {
              rule: "Edits get their own page, never a modal.",
              why: "A form in a dialog loses its draft on Esc and can’t be linked to.",
            },
            {
              rule: "Tooltips explain; they never hold the only copy of a fact.",
              why: "Touch screens and screen readers may never see them.",
            },
            {
              rule: "The palette is for panels with more than a handful of pages.",
              why: "A three-page panel doesn’t need it; one with repeated page actions does.",
            },
          ]}
        />
        <DesignRef section="Components › Overlays, Components › Shell and navigation, Voice and copy" />
      </DocSection>
    </DocPage>
  )
}
