"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"

export function DialogsExample() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)

  return (
    <div className="flex flex-wrap gap-2">
      {/* Triggers are outline; only the confirm button inside is destructive. */}
      <Button variant="outline" onClick={() => setOpen(true)}>
        Delete pool
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete pool eu-residential?"
        description="The pool stops serving immediately. Clients on it reconnect through the nearest edge."
        action="Delete pool"
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 800))
          toast.add({ title: "Pool deleted", type: "success" })
        }}
      />

      <Button variant="outline" onClick={() => setTyped(true)}>
        Delete node
      </Button>
      <ConfirmDialog
        open={typed}
        onOpenChange={setTyped}
        title="Delete bom-exit-02?"
        description="Its probes and history are deleted and its address is freed. This can’t be undone."
        action="Delete node"
        typeToConfirm="bom-exit-02"
        onConfirm={() => {
          toast.add({ title: "Node deleted", type: "success" })
        }}
      />

      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>
          Open details sheet
        </SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              Probe <span className="font-mono">40129</span>
            </SheetTitle>
            <SheetDescription>
              Sheets show a record without leaving the list. Use them for
              read-mostly details. Edits get their own page.
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    </div>
  )
}
