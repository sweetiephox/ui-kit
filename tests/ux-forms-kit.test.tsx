import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

const push = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh, back: vi.fn() }),
  usePathname: () => "/edit",
  useSearchParams: () => new URLSearchParams(),
}))

import { DateTimeField } from "@/components/kit/date-field"
import { FormBar, focusFormBarStatus } from "@/components/kit/form-bar"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { SelectField } from "@/components/kit/select-field"
import { ApiError, fieldErrors } from "@/lib/api"

const FIELDS = ["name", "tags"] as const

describe("fieldErrors keeps what no field shows", () => {
  const err = new ApiError(422, "x", [
    { loc: ["body", "name"], msg: "Taken." },
    { loc: ["body", "tags", 0], msg: "Lowercase." },
    { loc: ["body", "limits"], msg: "Too many." },
    { loc: ["body"], msg: "Edit conflict." },
    { msg: "Try again later." },
  ])

  it("puts nested locs on their field and the rest in other", () => {
    expect(fieldErrors(err, FIELDS)).toEqual({
      fields: { name: "Taken.", tags: "Lowercase." },
      other: ["limits: Too many.", "Edit conflict.", "Try again later."],
    })
  })

  it("a 422 with one plain message goes to other", () => {
    const plain = new ApiError(
      422,
      "Edit conflict: reload.",
      "Edit conflict: reload."
    )
    expect(fieldErrors(plain, FIELDS)).toEqual({
      fields: {},
      other: ["Edit conflict: reload."],
    })
  })

  it("not a 422: nothing (the caller toasts it)", () => {
    expect(fieldErrors(new ApiError(500, "boom"), FIELDS)).toEqual({
      fields: {},
      other: [],
    })
  })

  it("the one-argument form is unchanged", () => {
    expect(fieldErrors(err)).toEqual({
      name: "Taken.",
      "tags.0": "Lowercase.",
      limits: "Too many.",
    })
  })
})

function Editor({
  onSave,
  dirty = true,
}: {
  onSave: () => void
  dirty?: boolean
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
    >
      <input aria-label="Title" />
      <div className="cm-editor">
        <div contentEditable aria-label="Code" />
      </div>
      <FormBar status="1 unsaved change." errors={["Edit conflict."]}>
        <button type="submit" disabled={!dirty}>
          Save
        </button>
      </FormBar>
    </form>
  )
}

describe("FormBar", () => {
  it("lists the server's leftover errors as an alert", () => {
    render(<Editor onSave={() => {}} />)
    expect(screen.getByRole("alert")).toHaveTextContent("Edit conflict.")
  })

  it("⌘S / Ctrl+S submits through the bar's submit button", () => {
    const onSave = vi.fn()
    render(<Editor onSave={onSave} />)
    const title = screen.getByLabelText("Title")
    title.focus()
    const event = fireEvent.keyDown(title, { key: "s", metaKey: true })
    expect(event).toBe(false) // default prevented: no browser "Save page"
    expect(onSave).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(title, { key: "S", ctrlKey: true })
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it("never in a code editor; with nothing to save it focuses the status", () => {
    const onSave = vi.fn()
    const { rerender } = render(<Editor onSave={onSave} />)
    fireEvent.keyDown(screen.getByLabelText("Code"), {
      key: "s",
      metaKey: true,
    })
    expect(onSave).not.toHaveBeenCalled()

    rerender(<Editor onSave={onSave} dirty={false} />)
    const title = screen.getByLabelText("Title")
    fireEvent.keyDown(title, { key: "s", metaKey: true })
    expect(onSave).not.toHaveBeenCalled()
    expect(document.activeElement).toHaveTextContent("1 unsaved change.")
  })

  it("focusFormBarStatus focuses the status line", () => {
    render(<Editor onSave={() => {}} />)
    act(() => focusFormBarStatus(screen.getByLabelText("Title")))
    expect(document.activeElement?.getAttribute("data-slot")).toBe(
      "form-bar-status"
    )
  })
})

describe("useLeaveGuard.done", () => {
  it("does nothing once the page has been left", () => {
    window.history.replaceState(null, "", "/edit")
    replace.mockClear()
    const { result, unmount } = renderHook(() => useLeaveGuard(true))
    const { done } = result.current
    unmount()
    done("/records/1")
    expect(replace).not.toHaveBeenCalled()
  })

  it("still goes there while the page is up", async () => {
    window.history.replaceState(null, "", "/edit")
    replace.mockClear()
    const { result } = renderHook(() => useLeaveGuard(false))
    act(() => result.current.done("/records/1"))
    expect(replace).toHaveBeenCalledWith("/records/1")
  })
})

function TimeHost() {
  const [value, setValue] = useState("2026-11-18T09:00")
  return (
    <>
      <DateTimeField id="from" label="From" value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  )
}

describe("DateTimeField time check", () => {
  it("a time that doesn't parse stays, is invalid and says why", () => {
    render(<TimeHost />)
    const time = screen.getByLabelText("From time, HH:MM")
    fireEvent.change(time, { target: { value: "25:61" } })
    fireEvent.blur(time)
    expect(time).toHaveValue("25:61")
    expect(time).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/A time from 00:00 to 23:59/)).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("2026-11-18T09:00")

    fireEvent.change(time, { target: { value: "10:30" } })
    expect(time).not.toHaveAttribute("aria-invalid")
    expect(screen.getByRole("status")).toHaveTextContent("2026-11-18T10:30")
  })
})

function Pick() {
  const [value, setValue] = useState<string | null>(null)
  return (
    <SelectField
      aria-label="Region"
      value={value}
      onValueChange={setValue}
      placeholder="Pick a region"
      options={[
        { value: "eu", label: "EU West" },
        { value: "us", label: "US East" },
      ]}
    />
  )
}

describe("Select: a letter on a closed select", () => {
  it("opens it instead of changing the value unseen", async () => {
    render(<Pick />)
    const trigger = screen.getByRole("combobox", { name: "Region" })
    trigger.focus()
    await act(async () => {
      fireEvent.keyDown(trigger, { key: "e" })
    })
    expect(trigger).toHaveAttribute("aria-expanded", "true")
    expect(trigger).toHaveTextContent("Pick a region")
  })
})
