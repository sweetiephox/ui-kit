/**
 * The demo's editors (review findings 1, 2, 15, 27): a save sends and keeps
 * what the form shows, Undo after Discard never overwrites a newer edit,
 * Settings saves against a revision and rebases on a conflict, and the
 * webhook rule is checked as you type.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
}))
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/demo/nodes/ams-edge-01/edit",
  useSearchParams: () => new URLSearchParams(),
}))

type Added = { title?: string; actionProps?: { onClick?: () => void } }
const toasts = vi.hoisted(() => ({
  added: [] as Added[],
  close: vi.fn(),
}))
vi.mock("@/components/ui/toast", () => ({
  toast: {
    add: (options: Added) => {
      toasts.added.push(options)
      return `t${toasts.added.length}`
    },
    close: toasts.close,
  },
}))

const api = vi.hoisted(() => ({
  updateNode: vi.fn(),
  createNode: vi.fn(),
  saveSettings: vi.fn(),
  settings: vi.fn(),
}))
vi.mock("@/lib/demo-api", () => ({ demoApi: api }))

import { NodeForm } from "@/components/examples/node-form"
import { SettingsScreen } from "@/components/examples/settings-screen"
import { ApiError } from "@/lib/api"
import { DEFAULT_SETTINGS, type NodeInput } from "@/lib/demo-backend"

const NODE: NodeInput = {
  name: "ams-edge-01",
  region: "eu-west",
  role: "edge",
  address: "10.20.11.11",
  capacity: 2000,
  team: "core",
  tags: ["wireguard"],
  note: "",
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** The last Discard's Undo; toastUndo runs onUndo a microtask later. */
const lastUndo = () => {
  const undo = toasts.added.findLast((t) => t.title === "Changes discarded")
  return () =>
    act(async () => {
      undo!.actionProps!.onClick!()
      await Promise.resolve()
    })
}

beforeEach(() => {
  vi.clearAllMocks()
  toasts.added.length = 0
})

describe("NodeForm save (1)", () => {
  const note = () => document.getElementById("node-note") as HTMLTextAreaElement

  it("locks the fields while the save runs, then leaves with what was sent", async () => {
    const pending = deferred<unknown>()
    api.updateNode.mockReturnValue(pending.promise)
    render(<NodeForm editing="ams-edge-01" initial={NODE} />)
    fireEvent.change(note(), { target: { value: "first edit" } })
    fireEvent.click(screen.getByRole("button", { name: "Save node" }))

    expect(api.updateNode).toHaveBeenCalledWith(
      "ams-edge-01",
      expect.objectContaining({ note: "first edit" })
    )
    // A second edit can't start while the first is in flight.
    expect(note()).toBeDisabled()
    expect(document.getElementById("node-address")).toBeDisabled()

    await act(async () => pending.resolve({}))
    // The leave guard steps off its spare history entry first.
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/demo/nodes/ams-edge-01")
    )
  })

  it("unlocks the fields when the save fails", async () => {
    api.updateNode.mockRejectedValue(new Error("boom"))
    render(<NodeForm editing="ams-edge-01" initial={NODE} />)
    fireEvent.change(note(), { target: { value: "first edit" } })
    fireEvent.click(screen.getByRole("button", { name: "Save node" }))
    await waitFor(() => expect(note()).not.toBeDisabled())
    expect(note().value).toBe("first edit")
    expect(nav.replace).not.toHaveBeenCalled()
  })
})

describe("Undo after Discard (15)", () => {
  const note = () => document.getElementById("node-note") as HTMLTextAreaElement

  it("Undo right after Discard brings the edits back", async () => {
    render(<NodeForm editing="ams-edge-01" initial={NODE} />)
    fireEvent.change(note(), { target: { value: "First draft" } })
    fireEvent.click(screen.getByRole("button", { name: "Discard" }))
    expect(note().value).toBe("")
    await lastUndo()()
    expect(note().value).toBe("First draft")
  })

  it("a newer edit closes the toast, and a late Undo leaves it alone", async () => {
    render(<NodeForm editing="ams-edge-01" initial={NODE} />)
    fireEvent.change(note(), { target: { value: "First draft" } })
    fireEvent.click(screen.getByRole("button", { name: "Discard" }))
    const undo = lastUndo()
    fireEvent.change(note(), {
      target: { value: "Newer independent draft" },
    })
    expect(toasts.close).toHaveBeenCalledWith(`t${toasts.added.length}`)
    await undo()
    expect(note().value).toBe("Newer independent draft")
  })

  it("Settings: the same", async () => {
    render(<SettingsScreen initial={DEFAULT_SETTINGS} />)
    const slow = () =>
      document.getElementById("setting-slowAfterMs") as HTMLInputElement
    fireEvent.change(slow(), { target: { value: "175" } })
    fireEvent.click(screen.getByRole("button", { name: "Discard" }))
    const undo = lastUndo()
    fireEvent.change(slow(), { target: { value: "200" } })
    await undo()
    expect(slow().value).toBe("200")
  })
})

describe("Settings saves against a revision (2)", () => {
  const field = (key: string) =>
    document.getElementById(`setting-${key}`) as HTMLInputElement

  async function reviewAndSave() {
    // The previous save's dialog closes after its spinner's minimum time.
    fireEvent.click(
      await screen.findByRole("button", { name: "Review and save" })
    )
    const confirm = await screen.findByRole("button", { name: "Save settings" })
    await act(async () => fireEvent.click(confirm))
  }

  it("sends the revision it read and takes the server's record", async () => {
    api.saveSettings.mockResolvedValue({
      ...DEFAULT_SETTINGS,
      keepProbesDays: 31,
      // Someone else's save, merged by the server.
      slowAfterMs: 175,
      revision: 2,
    })
    render(<SettingsScreen initial={DEFAULT_SETTINGS} />)
    fireEvent.change(field("keepProbesDays"), { target: { value: "31" } })
    await reviewAndSave()
    expect(api.saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ revision: 0, keepProbesDays: 31 })
    )
    await waitFor(() => expect(field("slowAfterMs").value).toBe("175"))
    expect(screen.getByText("Everything is saved.")).toBeInTheDocument()
  })

  it("on a conflict, rebases onto the latest and keeps the edits on top", async () => {
    api.saveSettings.mockRejectedValue(
      new ApiError(409, "Someone else changed slowAfterMs", "…")
    )
    api.settings.mockResolvedValue({
      ...DEFAULT_SETTINGS,
      slowAfterMs: 175,
      revision: 1,
    })
    render(<SettingsScreen initial={DEFAULT_SETTINGS} />)
    fireEvent.change(field("keepProbesDays"), { target: { value: "31" } })
    await reviewAndSave()
    await waitFor(() => expect(field("slowAfterMs").value).toBe("175"))
    expect(field("keepProbesDays").value).toBe("31")
    expect(
      screen.getAllByText(/Slow after is now 175 ms/).length
    ).toBeGreaterThan(0)
    // A second save goes out against the new revision.
    api.saveSettings.mockResolvedValue({
      ...DEFAULT_SETTINGS,
      slowAfterMs: 175,
      keepProbesDays: 31,
      revision: 2,
    })
    await reviewAndSave()
    expect(api.saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({
        revision: 1,
        keepProbesDays: 31,
        slowAfterMs: 175,
      })
    )
  })
})

describe("Settings webhook (27)", () => {
  it("flags an address with no host as you type", () => {
    render(<SettingsScreen initial={DEFAULT_SETTINGS} />)
    const hook = document.getElementById(
      "setting-alertWebhook"
    ) as HTMLInputElement
    fireEvent.change(hook, { target: { value: "https://" } })
    expect(hook).toHaveAttribute("aria-invalid", "true")
    expect(
      screen.getByText("1 value to fix before saving.")
    ).toBeInTheDocument()
  })
})
