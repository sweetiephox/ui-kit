import { act, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/demo/nodes",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock("@/hooks/use-commands", () => ({ useCommands: () => {} }))
vi.mock("@/lib/demo-api", () => ({
  demoApi: {
    nodes: () => Promise.reject(new Error("The backend is down.")),
  },
}))

import { NodeList } from "@/components/examples/node-list"

describe("node list during an outage (first load failed)", () => {
  it("shows the error only: no empty state, no counts, no table", async () => {
    await act(async () => {
      render(
        <NodeList
          initial={undefined}
          initialKey="||||||name|"
          initialError="The backend is down."
        />
      )
    })
    expect(screen.getByText("Couldn’t load nodes")).toBeTruthy()
    expect(screen.queryByText(/No nodes enrolled yet/)).toBeNull()
    expect(screen.queryByRole("table")).toBeNull()
    // The state chips keep working as filters, without made-up zero counts.
    const all = screen.getByRole("button", { name: "All" })
    expect(all.textContent).toBe("All")
    expect(
      (screen.getByRole("button", { name: /down/ }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
    expect(screen.queryByText("loading…")).toBeNull()
  })
})
