/**
 * The cursor pager can't advance the same cursor twice (the hook ignores a
 * repeat; the list starter disables Older/Newer until the current cursor's
 * page arrives), and the starter labels its pager by the sort.
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const nav = vi.hoisted(() => ({ search: new URLSearchParams() }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/items",
  useSearchParams: () => nav.search,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}))

import { useCursorPager } from "@/hooks/use-cursor-pager"
import { ItemList } from "@/templates/examples/list/app/(panel)/items/item-list"
import {
  ITEM_PARAMS,
  pollKey,
  toItemsQuery,
} from "@/templates/examples/list/lib/items-api"
import { itemsPage } from "@/templates/examples/list/lib/items-stub"

describe("useCursorPager", () => {
  it("ignores a cursor already on the stack (a double click)", () => {
    const { result } = renderHook(() => useCursorPager("a"))
    act(() => result.current.next("25", 25))
    act(() => result.current.next("25", 25))
    expect(result.current).toMatchObject({ cursor: "25", page: 2, offset: 25 })
    act(() => result.current.next("50", 25))
    act(() => result.current.prev())
    act(() => result.current.next("50", 25)) // forward again after going back
    expect(result.current).toMatchObject({ cursor: "50", page: 3, offset: 50 })
  })
})

describe("the list starter's pager", () => {
  let held: { resolve: () => void; fail: () => void }[] = []

  beforeEach(() => {
    nav.search = new URLSearchParams()
    held = []
    // Every page after the first waits until the test lets it through.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (url: string) =>
          new Promise<Response>((resolve, reject) => {
            const q = Object.fromEntries(
              new URL(url, "http://panel").searchParams
            )
            held.push({
              resolve: () => resolve(Response.json(itemsPage(q))),
              fail: () =>
                resolve(Response.json({ detail: "down" }, { status: 503 })),
            })
            void reject
          })
      )
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const view = (sort = "name") => {
    const params = { ...ITEM_PARAMS, sort }
    nav.search = new URLSearchParams(sort === "name" ? "" : `sort=${sort}`)
    return render(
      <ItemList
        initial={itemsPage(toItemsQuery(params, null))}
        initialKey={pollKey(params, null)}
        initialAt={Date.now()}
        initialError={null}
      />
    )
  }
  const range = () =>
    screen.getAllByText(/of 60/).map((el) => el.textContent?.trim())[0]

  it("advances once when Next is clicked twice while the page loads", async () => {
    view()
    const next = () => screen.getAllByRole("button", { name: /Next/ })[0]
    expect(range()).toMatch(/1–25 of 60/)
    fireEvent.click(next())
    // Page two is in flight: Next is off, a second click does nothing.
    expect(next()).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(next())
    await act(async () => {
      held.at(-1)!.resolve()
    })
    expect(await screen.findByText("item-26")).toBeInTheDocument()
    expect(range()).toMatch(/26–50 of 60/)
  })

  it("after a failed page load, Previous still goes back", async () => {
    view()
    fireEvent.click(screen.getAllByRole("button", { name: /Next/ })[0])
    await act(async () => {
      held.at(-1)!.fail()
    })
    const prev = await screen.findAllByRole("button", { name: /Previous/ })
    expect(prev[0]).not.toHaveAttribute("aria-disabled")
    expect(screen.getAllByRole("button", { name: /Next/ })[0]).toHaveAttribute(
      "aria-disabled",
      "true"
    )
    fireEvent.click(prev[0])
    expect(range()).toMatch(/1–25 of 60/)
  })

  it("says Previous / Next for a name sort, Newer / Older for newest first", () => {
    const { unmount } = view("name")
    expect(
      screen.getAllByRole("button", { name: /Next/ }).length
    ).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: /Older/ })).toBeNull()
    unmount()
    view("-updated_at")
    expect(
      screen.getAllByRole("button", { name: /Older/ }).length
    ).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: /^Next/ })).toBeNull()
  })
})
