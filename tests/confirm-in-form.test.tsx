import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"

/**
 * A ConfirmDialog (and LeaveGuardDialog, built on it) is portaled out of the
 * page's DOM, but React passes synthetic events up the component tree, portals
 * included. Rendered inside a <form>, the dialog's own submit used to reach
 * that form's onSubmit: "Discard" on a create page's leave guard created the
 * record it was meant to throw away.
 */
describe("ConfirmDialog inside a form", () => {
  it("confirming never submits the form around it", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    const onConfirm = vi.fn()
    render(
      <form onSubmit={onSubmit}>
        <input name="name" defaultValue="draft" />
        <ConfirmDialog
          open
          onOpenChange={() => {}}
          title="Discard your changes?"
          description="Your unsaved changes are lost if you leave this page."
          action="Discard"
          onConfirm={onConfirm}
        />
      </form>
    )
    fireEvent.click(await screen.findByRole("button", { name: "Discard" }))
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("Enter in the type-to-confirm box confirms, and only the dialog", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    const onConfirm = vi.fn()
    render(
      <form onSubmit={onSubmit}>
        <ConfirmDialog
          open
          onOpenChange={() => {}}
          title="Remove nightly-sync?"
          description="Gone."
          action="Remove node"
          typeToConfirm="nightly-sync"
          onConfirm={onConfirm}
        />
      </form>
    )
    const input = await screen.findByRole("textbox")
    fireEvent.change(input, { target: { value: "nightly-sync" } })
    fireEvent.submit(input)
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("the text to type has its own copy button", async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Remove nightly-sync?"
        description="Gone."
        action="Remove node"
        typeToConfirm="nightly-sync"
        onConfirm={() => {}}
      />
    )
    expect(
      await screen.findByRole("button", { name: /copy the text to type/i })
    ).toBeTruthy()
    expect(screen.getByText("nightly-sync").className).toContain("md:text-sm")
  })
})
