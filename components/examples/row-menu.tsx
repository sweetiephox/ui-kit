"use client"

import { ArchiveIcon, CopyIcon, PencilIcon } from "lucide-react"

import { RowMenu } from "@/components/kit/row-menu"
import { toast } from "@/components/ui/toast"

export function RowMenuExample() {
  return (
    <RowMenu
      label="Actions for invoice 2041"
      items={[
        { label: "Edit", icon: PencilIcon, href: "#invoice-2041" },
        {
          label: "Duplicate",
          icon: CopyIcon,
          shortcut: "⌘D",
          onSelect: () => {
            toast.add({ title: "Invoice 2041 duplicated" })
          },
        },
        {
          label: "Archive",
          icon: ArchiveIcon,
          onSelect: () => {},
          // Last, red, and followed by an Undo toast.
          destructive: {
            title: "Invoice 2041 archived",
            onUndo: () => toast.add({ title: "Invoice 2041 restored" }),
          },
        },
      ]}
    />
  )
}
