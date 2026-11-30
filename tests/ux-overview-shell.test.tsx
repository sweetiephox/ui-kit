import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { NotificationsPage } from "@/lib/demo-api"

const api = vi.hoisted(() => ({
  nodes: vi.fn(),
  notifications: vi.fn(),
  markNotificationsRead: vi.fn(),
}))
vi.mock("@/lib/demo-api", () => ({ demoApi: api }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/demo",
}))

import {
  AttentionCount,
  AttentionLabel,
} from "@/components/examples/attention-badge"
import { DemoBell } from "@/components/examples/demo-bell"
import { OverviewDashboard } from "@/components/examples/overview-dashboard"
import { overview } from "@/lib/demo-backend"

const page = (unread: number): NotificationsPage => ({
  now: "2026-11-21T10:00:00Z",
  unread,
  items: [
    {
      id: "n1",
      at: "2026-11-21T09:50:00Z",
      tone: "danger",
      kind: "down",
      node: "lon-edge-02",
      title: "lon-edge-02 went down",
      body: "No answer to health checks.",
      href: "/demo/nodes/lon-edge-02",
      read: unread === 0,
    },
  ],
})

describe("the live attention badge", () => {
  beforeEach(() => api.nodes.mockReset())

  it("starts from the server's count, then shows the live total", async () => {
    api.nodes.mockResolvedValue({ total: 31 })
    render(
      <p>
        <AttentionCount initial={32} /> · <AttentionLabel initial={32} />
      </p>
    )
    expect(screen.getByText(/32 · 32 need attention/)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText(/31 · 31 need attention/)).toBeInTheDocument()
    )
    // One shared poll for both leaves, on the attention filter.
    expect(api.nodes).toHaveBeenCalledTimes(1)
    expect(api.nodes.mock.calls[0][0]).toEqual({ attention: "1", limit: "1" })
  })
})

describe("the overview's attention links", () => {
  it("says 8 of 32 and links All 32 and the stat to filters that reproduce them", () => {
    const data = overview()
    render(<OverviewDashboard data={data} />)
    expect(data.attentionTotal).toBe(32)
    expect(screen.getByText(/Showing 8 of 32\./)).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "All 32 nodes that need attention" })
    ).toHaveAttribute("href", "/demo/nodes?attention=1")
    expect(
      screen.getByRole("link", { name: /Open down and degraded nodes/ })
    ).toHaveAttribute("href", "/demo/nodes?state=down,degraded")
  })
})

describe("the demo bell", () => {
  beforeEach(() => {
    api.notifications.mockReset()
    api.markNotificationsRead.mockReset()
  })

  it("lists fleet alerts with links to their node and marks one read", async () => {
    let read = false
    api.notifications.mockImplementation(async () => page(read ? 0 : 1))
    api.markNotificationsRead.mockImplementation(async () => {
      read = true
      return { unread: 0 }
    })
    render(<DemoBell />)
    const bell = await screen.findByRole("button", {
      name: "Fleet alerts: 1 unread",
    })
    await act(async () => {
      fireEvent.click(bell)
    })
    expect(await screen.findByText("lon-edge-02 went down")).toBeInTheDocument()
    expect(screen.getByText("No answer to health checks.")).toBeInTheDocument()
    expect(screen.getByText("Open node").closest("a")).toHaveAttribute(
      "href",
      "/demo/nodes/lon-edge-02"
    )
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mark read" }))
    })
    expect(api.markNotificationsRead).toHaveBeenCalledWith(["n1"])
    // Read at once; the backend can't mark unread, so no button comes back.
    expect(
      screen.getByRole("button", { name: "Fleet alerts: nothing unread" })
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Mark unread" })).toBeNull()
  })

  it("rolls the read mark back when the request fails", async () => {
    api.notifications.mockResolvedValue(page(1))
    api.markNotificationsRead.mockRejectedValue(
      new Error("Service Unavailable")
    )
    render(<DemoBell />)
    const bell = await screen.findByRole("button", {
      name: "Fleet alerts: 1 unread",
    })
    await act(async () => {
      fireEvent.click(bell)
    })
    await act(async () => {
      fireEvent.click(
        await screen.findByRole("button", { name: "Mark all read" })
      )
    })
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Fleet alerts: 1 unread" })
      ).toBeInTheDocument()
    )
  })
})
