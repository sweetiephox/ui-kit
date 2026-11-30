import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
let search = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/nodes",
  useSearchParams: () => search,
}))

const setTheme = vi.fn()
vi.mock("next-themes", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme }),
}))

import { CommandPalette } from "@/components/kit/command-palette"
import { NavTrailRecorder, useTrailEntries } from "@/components/kit/nav-trail"
import { SearchInput } from "@/components/kit/search-input"
import { ShellNav } from "@/components/kit/shell-nav"
import { ThemeProvider } from "@/components/theme-provider"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useCommands, usePaletteSearch } from "@/hooks/use-commands"
import { useSearchState } from "@/hooks/use-search-state"
import {
  getPaletteSearches,
  openCommandPalette,
  paletteFilter,
  recentFilters,
  type PaletteSearch,
} from "@/lib/commands"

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
beforeEach(() => {
  push.mockClear()
  setTheme.mockClear()
  search = new URLSearchParams()
})

const NAV = [{ label: "Fleet", items: [{ href: "/nodes", label: "Nodes" }] }]
const dialog = () => screen.queryByRole("dialog")

function Searchable({ source }: { source: PaletteSearch }) {
  usePaletteSearch(source)
  return null
}

async function typeInPalette(text: string) {
  const input = await screen.findByRole("combobox", {
    name: "Search pages and actions",
  })
  fireEvent.change(input, { target: { value: text } })
  return input
}

describe("entity search in the palette", () => {
  it("registers while mounted", () => {
    const { unmount } = renderHook(() =>
      usePaletteSearch({ id: "n", name: "Nodes", search: async () => [] })
    )
    expect(getPaletteSearches().map((s) => s.id)).toEqual(["n"])
    unmount()
    expect(getPaletteSearches()).toEqual([])
  })

  it("debounces, aborts the superseded call, groups by name, and Enter opens the first result", async () => {
    const calls: { q: string; signal: AbortSignal }[] = []
    const source: PaletteSearch = {
      id: "nodes",
      name: "Nodes",
      search: async (q, signal) => {
        calls.push({ q, signal })
        return [
          {
            id: "fra-edge-07",
            label: "fra-edge-07",
            href: "/nodes/fra-edge-07",
          },
        ]
      },
      listHref: (q) => `/nodes?q=${encodeURIComponent(q)}`,
    }
    render(
      <>
        <Searchable source={source} />
        <CommandPalette nav={NAV} />
      </>
    )
    act(() => openCommandPalette())
    const input = await typeInPalette("fr")
    fireEvent.change(input, { target: { value: "fra-edge" } })
    // Debounced: only the last text is searched.
    await vi.waitFor(() => expect(calls.map((c) => c.q)).toEqual(["fra-edge"]))
    const option = await screen.findByRole("option", { name: /fra-edge-07/ })
    expect(
      option.closest("[cmdk-group]")?.querySelector("[cmdk-group-heading]")
    ).toHaveTextContent("Nodes")
    expect(
      screen.getByRole("option", { name: /Search nodes for “fra-edge”/ })
    ).toBeInTheDocument()
    // The first result takes the highlight from the list row.
    await vi.waitFor(() =>
      expect(option).toHaveAttribute("aria-selected", "true")
    )
    fireEvent.keyDown(input, { key: "Enter" })
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/nodes/fra-edge-07")
    )
  })

  it("aborts a running search when the text changes", async () => {
    const signals: AbortSignal[] = []
    const source: PaletteSearch = {
      id: "slow",
      name: "Things",
      search: (_q, signal) => {
        signals.push(signal)
        return new Promise(() => {})
      },
    }
    render(
      <>
        <Searchable source={source} />
        <CommandPalette nav={NAV} />
      </>
    )
    act(() => openCommandPalette())
    const input = await typeInPalette("abc")
    await vi.waitFor(() => expect(signals).toHaveLength(1))
    fireEvent.change(input, { target: { value: "abcd" } })
    expect(signals[0].aborted).toBe(true)
  })

  it("the list row opens the entity's list for the text typed", async () => {
    render(
      <>
        <Searchable
          source={{
            id: "nodes",
            name: "Nodes",
            search: async () => [],
            listHref: (q) => `/nodes?q=${encodeURIComponent(q)}`,
          }}
        />
        <CommandPalette nav={NAV} />
      </>
    )
    act(() => openCommandPalette())
    await typeInPalette("ams-*")
    fireEvent.click(
      await screen.findByRole("option", { name: /Search nodes for “ams-\*”/ })
    )
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/nodes?q=ams-*"))
  })
})

describe("`/` and `d`", () => {
  it("`/` opens the palette on a page with no list search", async () => {
    render(
      <ThemeProvider>
        <CommandPalette nav={NAV} />
      </ThemeProvider>
    )
    fireEvent.keyDown(document.body, { key: "/" })
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("`/` is the search box's where there is one", () => {
    render(
      <ThemeProvider>
        <CommandPalette nav={NAV} />
        <SearchInput id="q" value="" onChange={() => {}} />
      </ThemeProvider>
    )
    fireEvent.keyDown(document.body, { key: "/" })
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("searchbox"))
  })

  it("neither fires while typing in a field", () => {
    render(
      <ThemeProvider>
        <CommandPalette nav={NAV} />
        <input aria-label="Name" />
      </ThemeProvider>
    )
    const field = screen.getByRole("textbox", { name: "Name" })
    field.focus()
    fireEvent.keyDown(field, { key: "d" })
    fireEvent.keyDown(field, { key: "/" })
    expect(setTheme).not.toHaveBeenCalled()
    expect(dialog()).toBeNull()
  })
})

describe("Recent says what it filtered", () => {
  it("describes the URL's filters, leaving out sort and paging", () => {
    expect(
      recentFilters("/nodes?state=down&region=eu-west,us-east&q=fra&sort=-load")
    ).toBe("down, eu-west, us-east, “fra”")
    expect(recentFilters("/nodes?expiring=1&cursor=abc")).toBe("expiring")
    expect(recentFilters("/nodes")).toBe("")
  })
})

describe("ranking and scoping", () => {
  it("a label that is the search without spaces ranks first", () => {
    expect(paletteFilter("x", "filter bar", ["FilterBar"])).toBe(1)
    expect(
      paletteFilter("x", "filter bar", ["Which one", "FilterBar"])
    ).toBeLessThan(paletteFilter("x", "filter bar", ["FilterBar"]))
  })

  it("lists the index only once something is typed, and only the allowed command groups", async () => {
    function Page() {
      useCommands([
        { id: "demo:x", label: "Enrol a node", group: "Nodes", href: "/x" },
        { id: "ex:y", label: "Probe example", group: "Example", run: () => {} },
      ])
      return (
        <CommandPalette
          nav={NAV}
          commandGroups={["Example"]}
          index={[
            {
              href: "/tables#list-table",
              label: "ListTable and Pager",
              group: "Tables",
              keywords: ["ListTable", "Pager"],
            },
          ]}
        />
      )
    }
    render(<Page />)
    act(() => openCommandPalette())
    await screen.findByRole("option", { name: "Probe example" })
    expect(screen.queryByRole("option", { name: "Enrol a node" })).toBeNull()
    expect(screen.queryByRole("option", { name: /ListTable/ })).toBeNull()
    await typeInPalette("listtable")
    fireEvent.click(
      await screen.findByRole("option", { name: "ListTable and Pager" })
    )
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/tables#list-table")
    )
  })
})

describe("the trail follows URL-state writes", () => {
  it("useSearchState updates the trail's top entry", async () => {
    window.history.replaceState(null, "", "/nodes")
    function Page() {
      const [, set] = useSearchState({ state: "", q: "" })
      const entries = useTrailEntries()
      return (
        <>
          <NavTrailRecorder />
          <button onClick={() => set({ state: "down", q: "fra" })}>
            filter
          </button>
          <output>{entries.at(-1)?.url}</output>
        </>
      )
    }
    render(<Page />)
    await vi.waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("/nodes")
    )
    fireEvent.click(screen.getByRole("button", { name: "filter" }))
    expect(screen.getByRole("status")).toHaveTextContent(
      "/nodes?state=down&q=fra"
    )
  })
})

describe("the badge in the icon rail", () => {
  it("names the count for screen readers and in the tooltip; a dot in the rail", () => {
    render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={false}>
          <ShellNav
            home="/"
            groups={[
              {
                items: [
                  {
                    href: "/nodes",
                    label: "Nodes",
                    badge: 32,
                    badgeLabel: "32 need attention",
                  },
                ],
              },
            ]}
          />
        </SidebarProvider>
      </TooltipProvider>
    )
    expect(
      screen.getByRole("link", { name: /^Nodes\s*,\s*32 need attention$/ })
    ).toBeInTheDocument()
    expect(
      document.querySelector("[data-slot=sidebar-menu-dot]")
    ).toBeInTheDocument()
  })
})
