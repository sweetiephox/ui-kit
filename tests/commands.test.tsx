import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/here",
}))

const setTheme = vi.fn()
vi.mock("next-themes", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme }),
}))

import { CommandPalette } from "@/components/kit/command-palette"
import { SearchInput } from "@/components/kit/search-input"
import { ThemeProvider } from "@/components/theme-provider"
import { useCommands } from "@/hooks/use-commands"
import {
  getCommands,
  openCommandPalette,
  paletteFilter,
  registerCommands,
  type Command,
} from "@/lib/commands"
import { isPaletteShortcut, isTypingTarget } from "@/lib/shortcuts"

beforeAll(() => {
  // cmdk and Base UI reach for these; jsdom has neither.
  Element.prototype.scrollIntoView ??= () => {}
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
beforeEach(() => {
  push.mockClear()
  setTheme.mockClear()
})

const ids = () => getCommands().map((c) => c.id)

describe("the registry", () => {
  it("adds, replaces by id, and removes exactly what it added", () => {
    const first = registerCommands([{ id: "a", label: "A", run: () => {} }])
    const second = registerCommands([
      { id: "a", label: "A again", run: () => {} },
      { id: "b", label: "B", href: "/b" },
    ])
    expect(ids()).toEqual(["a", "b"])
    expect(getCommands()[0].label).toBe("A again")
    // The first registration's "a" was replaced: removing it is a no-op.
    first()
    expect(ids()).toEqual(["a", "b"])
    second()
    expect(ids()).toEqual([])
  })
})

describe("paletteFilter", () => {
  it("needs every word, in any order, in the label or keywords", () => {
    const kw = ["Drain every degraded node", "retry"]
    expect(paletteFilter("x", "", kw)).toBe(1)
    expect(paletteFilter("x", "degraded drain", kw)).toBeGreaterThan(0)
    expect(paletteFilter("x", "retry", kw)).toBeGreaterThan(0)
    expect(paletteFilter("x", "dar", kw)).toBe(0)
  })
  it("ranks a label that starts with the search first", () => {
    expect(paletteFilter("x", "dark", ["Dark theme"])).toBeGreaterThan(
      paletteFilter("x", "dark", ["Follow the theme", "dark"])
    )
  })
})

describe("useCommands", () => {
  it("registers while mounted and cleans up on unmount", () => {
    const { unmount } = renderHook(() =>
      useCommands([{ id: "page:x", label: "Do X", run: () => {} }])
    )
    expect(ids()).toEqual(["page:x"])
    unmount()
    expect(ids()).toEqual([])
  })

  it("re-registers only when a command changes, and runs the latest closure", () => {
    const calls: number[] = []
    const { rerender, unmount } = renderHook(
      ({ n, label }) =>
        useCommands([{ id: "page:n", label, run: () => calls.push(n) }]),
      { initialProps: { n: 1, label: "Count" } }
    )
    const before = getCommands()[0]
    rerender({ n: 2, label: "Count" })
    expect(getCommands()[0]).toBe(before)
    getCommands()[0].run?.()
    expect(calls).toEqual([2])
    rerender({ n: 3, label: "Count again" })
    expect(getCommands()[0]).not.toBe(before)
    expect(getCommands()[0].label).toBe("Count again")
    unmount()
  })
})

describe("shortcuts", () => {
  const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
    key: k,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...mods,
  })
  it("⌘K and Ctrl+K, nothing else", () => {
    expect(isPaletteShortcut(key("k", { metaKey: true }))).toBe(true)
    expect(isPaletteShortcut(key("K", { ctrlKey: true }))).toBe(true)
    expect(isPaletteShortcut(key("k"))).toBe(false)
    expect(isPaletteShortcut(key("k", { metaKey: true, shiftKey: true }))).toBe(
      false
    )
    expect(isPaletteShortcut(key("b", { metaKey: true }))).toBe(false)
  })
  it("knows when the reader is typing", () => {
    const input = document.createElement("input")
    const div = document.createElement("div")
    const dialog = document.createElement("div")
    dialog.setAttribute("role", "dialog")
    const inside = document.createElement("button")
    dialog.append(inside)
    expect(isTypingTarget(input)).toBe(true)
    expect(isTypingTarget(div)).toBe(false)
    expect(isTypingTarget(inside)).toBe(true)
    expect(isTypingTarget(null)).toBe(false)
  })
})

const NAV = [{ label: "Fleet", items: [{ href: "/nodes", label: "Nodes" }] }]

function Page({ commands = [] }: { commands?: Command[] }) {
  useCommands(commands)
  return (
    <ThemeProvider>
      <CommandPalette nav={NAV} />
      <SearchInput id="q" value="" onChange={() => {}} />
    </ThemeProvider>
  )
}

const dialog = () => screen.queryByRole("dialog")

describe("CommandPalette", () => {
  it("⌘K opens it, ⌘K again closes it; Ctrl+K opens it too", async () => {
    render(<Page />)
    expect(dialog()).toBeNull()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    await vi.waitFor(() => expect(dialog()).toBeNull())
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("works from inside an input (a chord, not a letter)", async () => {
    render(<Page />)
    const search = screen.getByRole("searchbox")
    search.focus()
    fireEvent.keyDown(search, { key: "k", ctrlKey: true })
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("typing d or / in its search changes no theme and focuses no search box", async () => {
    render(<Page />)
    // Outside any field, d flips the theme (the baseline).
    fireEvent.keyDown(document.body, { key: "d" })
    expect(setTheme).toHaveBeenCalledTimes(1)
    setTheme.mockClear()

    act(() => openCommandPalette())
    const input = await screen.findByRole("combobox", {
      name: "Search pages and actions",
    })
    input.focus()
    fireEvent.keyDown(input, { key: "d" })
    fireEvent.keyDown(input, { key: "/" })
    expect(setTheme).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(input)
  })

  it("lists nav, page commands and the theme; runs after closing", async () => {
    const run = vi.fn()
    render(
      <Page
        commands={[
          { id: "p:run", label: "Run everything", group: "Nodes", run },
        ]}
      />
    )
    act(() => openCommandPalette())
    fireEvent.click(
      await screen.findByRole("option", { name: "Run everything" })
    )
    // Not yet: the palette closes first, then the command runs.
    expect(run).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1))

    act(() => openCommandPalette())
    fireEvent.click(await screen.findByRole("option", { name: "Nodes" }))
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/nodes"))

    act(() => openCommandPalette())
    fireEvent.click(await screen.findByRole("option", { name: "Dark theme" }))
    await vi.waitFor(() => expect(setTheme).toHaveBeenCalledWith("dark"))
  })
})
