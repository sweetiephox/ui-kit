import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  usePathname: () => "/certs/5f3a9c0d1e2b4a6f8c7d9e0f1a2b3c4d5e6f7a8b",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

import { ShellBreadcrumb } from "@/components/kit/shell-nav"

const groups = [
  { label: "Access", items: [{ href: "/certs", label: "Certificates" }] },
]

describe("breadcrumb ids wait for their name", () => {
  it("holds a hex serial's place, invisible, until a page names it", () => {
    const serial = "5f3a9c0d1e2b4a6f8c7d9e0f1a2b3c4d5e6f7a8b"
    const { rerender } = render(<ShellBreadcrumb groups={groups} home="/" />)
    const pending = screen.getByText(serial)
    expect(pending.className).toContain("invisible")
    expect(pending.getAttribute("aria-hidden")).toBe("true")
    rerender(
      <ShellBreadcrumb
        groups={groups}
        home="/"
        labels={{ [serial]: "ops-laptop" }}
      />
    )
    expect(screen.getByText("ops-laptop")).toBeVisible()
  })
})
