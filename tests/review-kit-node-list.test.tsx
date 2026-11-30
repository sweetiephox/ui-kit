/**
 * Review 3 on the real list: a new filter's answer on its way (or failed)
 * leaves the previous rows on screen, and nothing on them can be selected or
 * acted on until the current answer is there.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/demo/nodes",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}))
vi.mock("@/hooks/use-commands", () => ({ useCommands: () => {} }))

const pending: {
  resolve: (v: unknown) => void
  reject: (e: unknown) => void
}[] = []
vi.mock("@/lib/demo-api", () => ({
  demoApi: {
    nodes: () =>
      new Promise((resolve, reject) => pending.push({ resolve, reject })),
    bulk: vi.fn(),
  },
}))

import { NodeList } from "@/components/examples/node-list"
import { nodesPage } from "@/lib/demo-backend"
import { NODE_PARAMS, pollKey, toNodesQuery } from "@/lib/demo-filters"

beforeAll(() => {
  Element.prototype.scrollIntoView ??= () => {}
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

const FIRST = nodesPage(toNodesQuery({ ...NODE_PARAMS }, null))
const first = FIRST.items[0].name

describe("NodeList rows from the previous filter (review 3)", () => {
  it("can't be selected or acted on while the new filter loads, nor after it fails", async () => {
    window.history.replaceState(null, "", "/demo/nodes")
    await act(async () => {
      render(
        <NodeList
          initial={FIRST}
          initialKey={pollKey({ ...NODE_PARAMS }, null)}
          initialAt={Date.now()}
          initialError={null}
        />
      )
    })
    const table = screen.getByRole("table", { name: "Nodes" })
    const box = within(table).getByRole("checkbox", {
      name: `Select ${first}`,
    })
    expect(box).not.toHaveAttribute("aria-disabled")

    // A new filter: its request hangs, the old rows stay (dimmed).
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^down/i }))
    })
    expect(pending.length).toBeGreaterThan(0)
    const stale = within(table).getByRole("checkbox", {
      name: `Select ${first}`,
    })
    expect(stale).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(stale)
    expect(stale).not.toBeChecked()
    expect(screen.queryByText(/selected/)).toBeNull()
    expect(
      within(table).getByRole("checkbox", {
        name: "Select all rows on this page",
      })
    ).toHaveAttribute("aria-disabled", "true")

    // Its row menu offers nothing that changes the node.
    await act(async () => {
      fireEvent.click(
        within(table).getByRole("button", { name: `Actions for ${first}` })
      )
    })
    const menu = await screen.findByRole("menu")
    for (const item of within(menu).getAllByRole("menuitem"))
      expect(item).toHaveAttribute("aria-disabled", "true")
    await act(async () => {
      fireEvent.keyDown(menu, { key: "Escape" })
    })

    // The new filter's request fails: still the old rows, still inert.
    await act(async () => {
      pending.at(-1)!.reject(new Error("The backend is down."))
    })
    expect(await screen.findByText("Couldn’t load nodes")).toBeInTheDocument()
    expect(
      within(table).getByRole("checkbox", { name: `Select ${first}` })
    ).toHaveAttribute("aria-disabled", "true")
  })
})
