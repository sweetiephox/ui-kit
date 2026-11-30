"use client"

import { Fragment } from "react"
import Link from "next/link"
import { MoreHorizontalIcon, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toastUndo } from "@/components/kit/undo-toast"
import { toast } from "@/components/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { safeHref } from "@/lib/safe-href"

export type RowMenuItem = {
  label: string
  icon?: LucideIcon
  /** Shown right-aligned: "⌘D", "⌥↑". */
  shortcut?: string
  disabled?: boolean
  /** One muted line under the label: why it is disabled ("Down: nothing
   *  to drain"). Read with the item. */
  hint?: string
  /** Navigation item: rendered as a link. Same-origin paths only
   *  (`safeHref`); any other href renders a disabled item. */
  href?: string
  /**
   * The action. May return a promise: a destructive item's Undo toast then
   * waits for it and shows only when it resolves; a rejection shows an
   * error toast instead (and is not left unhandled).
   */
  onSelect?: () => unknown
  /**
   * Destructive items (Delete, Reset node) are moved after a separator at
   * the end, styled red, and must say how to undo: after onSelect an Undo
   * toast shows `title` and calls this item's own `onUndo`. Make it restore
   * exactly what this item removed (e.g. re-insert that line at its position),
   * not a generic "undo last edit": the toast outlives later edits, and a blind undo would
   * revert whatever was done last instead.
   *
   * `"dialog"`: destructive, but a ConfirmDialog follows; placed and styled
   * the same, no toast here: the dialog's confirm raises the Undo toast.
   * Labels never end in "…" (DESIGN.md §13).
   */
  destructive?: { title: string; onUndo: () => void } | "dialog"
  /** Start a new group above this item. */
  separatorBefore?: boolean
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  !!value &&
  (typeof value === "object" || typeof value === "function") &&
  typeof (value as { then?: unknown }).then === "function"

/** Runs an item: its action, then (destructive) the Undo toast or (failure) an error toast. */
function runItem(item: RowMenuItem) {
  const done = () => {
    if (item.destructive && item.destructive !== "dialog")
      // Brief: a menu action is usually undoable elsewhere too (⌘Z, the save bar).
      toastUndo({
        title: item.destructive.title,
        onUndo: item.destructive.onUndo,
        timeout: 4000,
      })
  }
  const failed = () => {
    toast.add({
      title: `Couldn’t ${item.label.toLowerCase()}`,
      description:
        "Nothing to undo. Try again, or reload to see where it stands.",
      type: "error",
    })
  }
  let result: unknown
  try {
    result = item.onSelect?.()
  } catch {
    failed()
    return
  }
  // Only a promise waits: a plain handler's toast shows at once, as before.
  if (isThenable(result)) result.then(done, failed)
  else done()
}

/**
 * The "⋯" row menu (§5 Menus: not ☰, which means navigation). Items in the
 * order given, destructive ones last after a separator, each destructive
 * item followed by an Undo toast. Controlled `open` lets a row open it
 * from right-click or Shift+F10.
 *
 * A menu of one is not a menu: with a single item (no heading, not opened from
 * the row) RowMenu renders that action as a button instead. In a page header
 * (`size="icon"`) it is labelled; in a row it is an icon button named by the
 * item, with a tooltip.
 *
 *   <RowMenu label="Actions for invoice 2041" items={[
 *     { label: "Duplicate", icon: CopyIcon, onSelect: … },
 *     { label: "Edit", href: `/invoices/${id}/edit` },
 *     { label: "Delete", icon: Trash2Icon, shortcut: "⌘⌫", onSelect: () => archive(id),
 *       destructive: { title: "Invoice 2041 archived", onUndo: () => restore(id) } },
 *   ]} />
 */
export function RowMenu({
  label,
  items,
  heading,
  open,
  onOpenChange,
  align = "end",
  size = "icon-sm",
  variant = "ghost",
  className,
}: {
  /** Accessible name of the trigger: "Actions for invoice 2041". */
  label: string
  items: RowMenuItem[]
  /** Optional group label at the top (e.g. the record id). */
  heading?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  align?: "start" | "center" | "end"
  /**
   * `icon-sm`/ghost in a table row. In a page header next to other buttons,
   * match them: `size="icon"` and `variant="outline"` (DESIGN.md §7 RowMenu).
   */
  size?: "icon-xs" | "icon-sm" | "icon"
  variant?: "ghost" | "outline"
  className?: string
}) {
  const safe = items.filter((item) => !item.destructive)
  const destructive = items.filter((item) => item.destructive)
  const render = (item: RowMenuItem, index: number) => {
    const Icon = item.icon
    const content = (
      <>
        {Icon ? <Icon aria-hidden /> : null}
        {item.hint ? (
          <span className="grid min-w-0">
            <span>{item.label}</span>
            <span className="text-xs text-muted-foreground">{item.hint}</span>
          </span>
        ) : (
          item.label
        )}
        {item.shortcut ? (
          <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut>
        ) : null}
      </>
    )
    const href = safeHref(item.href)
    return (
      <Fragment key={`${item.label}-${index}`}>
        {item.separatorBefore && index > 0 ? <DropdownMenuSeparator /> : null}
        {href ? (
          <DropdownMenuItem
            disabled={item.disabled}
            render={<Link href={href} />}
          >
            {content}
          </DropdownMenuItem>
        ) : item.href !== undefined ? (
          // An off-site or malformed href from data: shown, not a link.
          <DropdownMenuItem disabled>{content}</DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            disabled={item.disabled}
            variant={item.destructive ? "destructive" : "default"}
            onClick={() => runItem(item)}
          >
            {content}
          </DropdownMenuItem>
        )}
      </Fragment>
    )
  }
  if (items.length === 1 && !heading && open === undefined) {
    const only = items[0]
    const Icon = only.icon
    const href = safeHref(only.href)
    const labelled = size === "icon"
    const shared = {
      variant,
      size: labelled ? ("default" as const) : size,
      "aria-label": labelled ? undefined : only.label,
      "data-slot": "row-action",
      className: cn(variant === "ghost" && "text-muted-foreground", className),
    }
    const content = (
      <>
        {Icon ? (
          <Icon aria-hidden data-icon={labelled ? "inline-start" : undefined} />
        ) : null}
        {labelled || !Icon ? only.label : null}
      </>
    )
    const button = href ? (
      <Button
        {...shared}
        disabled={only.disabled}
        nativeButton={false}
        render={<Link href={href} />}
      >
        {content}
      </Button>
    ) : (
      <Button
        {...shared}
        // An off-site href from data is shown, not followed (safeHref).
        disabled={only.disabled || only.href !== undefined}
        onClick={() => runItem(only)}
      >
        {content}
      </Button>
    )
    if (labelled || !Icon) return button
    return (
      <Tooltip>
        <TooltipTrigger render={button} />
        <TooltipContent>{only.hint ?? only.label}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant={variant}
            size={size}
            aria-label={label}
            data-slot="row-menu"
            // Phones: a 44px hit slop around the 28px button, so a near miss
            // opens the menu, not the row link under it.
            className={cn(
              variant === "ghost" && "text-muted-foreground",
              "max-sm:relative max-sm:after:absolute max-sm:after:-inset-2 max-sm:after:content-['']",
              className
            )}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        {heading ? (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>{heading}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        ) : null}
        {safe.map(render)}
        {destructive.length && safe.length ? <DropdownMenuSeparator /> : null}
        {destructive.map(render)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Keyboard and pointer openers for a row's menu: right-click and Shift+F10
 * (or the ContextMenu key). Spread on the row; pass `open`/`setOpen` to RowMenu.
 *
 *   const [menuOpen, setMenuOpen] = useState(false)
 *   <tr {...rowMenuOpeners(setMenuOpen)}> … <RowMenu open={menuOpen} onOpenChange={setMenuOpen} … />
 */
export function rowMenuOpeners(setOpen: (open: boolean) => void) {
  return {
    onContextMenu: (event: React.MouseEvent) => {
      if ((event.target as HTMLElement).closest("input,textarea")) return
      event.preventDefault()
      setOpen(true)
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (
        (event.key === "F10" && event.shiftKey) ||
        event.key === "ContextMenu"
      ) {
        event.preventDefault()
        setOpen(true)
      }
    },
  }
}
