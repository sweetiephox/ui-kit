import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { FolderIcon, UserIcon } from "lucide-react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/link", () => ({
  default: ({
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
    <a href={href} {...rest} />
  ),
}))

import { EntityChip, defineEntities } from "@/components/kit/entity-chip"
import { orderedKeys, valueText } from "@/components/kit/key-value-grid"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { OverflowList } from "@/components/kit/overflow-list"
import { Pager } from "@/components/kit/pager"
import { BulkBar } from "@/components/kit/bulk-bar"
import { Delta } from "@/components/kit/delta"
import { Freshness } from "@/components/kit/freshness"
import { Meter } from "@/components/kit/meter"
import { PageHeader } from "@/components/kit/page-header"
import { ErrorState, LoadingState, NoMatches } from "@/components/kit/states"
import { Spinner } from "@/components/ui/spinner"

describe("defineEntities / EntityChip", () => {
  const entities = defineEntities({
    project: {
      icon: FolderIcon,
      href: (p: { slug: string }) => `/projects/${p.slug}`,
      mono: true,
    },
    user: { icon: UserIcon, href: (p: { id: number }) => `/users/${p.id}` },
  })

  it("builds URLs and icons from the panel's registry", () => {
    expect(entities.hrefFor({ kind: "user", id: 7 })).toBe("/users/7")
    expect(entities.iconFor("project")).toBe(FolderIcon)
  })

  it("renders a typed chip as one link, mono when the kind says so", () => {
    render(
      <entities.Chip to={{ kind: "project", slug: "billing" }}>
        billing
      </entities.Chip>
    )
    const link = screen.getByRole("link", { name: "billing" })
    expect(link).toHaveAttribute("href", "/projects/billing")
    expect(link.querySelector(".font-mono")).not.toBeNull()
  })

  it("takes any icon and href for a section chip", () => {
    render(
      <EntityChip icon={UserIcon} href="/users?role=admin" trailing={3}>
        Admins
      </EntityChip>
    )
    const link = screen.getByRole("link")
    expect(link).toHaveAttribute("href", "/users?role=admin")
    expect(link).toHaveAttribute("title", "Admins 3")
  })
})

describe("KeyValueGrid helpers", () => {
  it("orders the given keys first, the rest A–Z, skipping absent ones", () => {
    expect(
      orderedKeys({ z: 1, b: 2, mode: 3, limit: 4 }, [
        "mode",
        "limit",
        "missing",
      ])
    ).toEqual(["mode", "limit", "b", "z"])
  })

  it("prints values as text", () => {
    expect(valueText(true)).toBe("Yes")
    expect(valueText(false)).toBe("No")
    expect(valueText([])).toBe("—")
    expect(valueText(null)).toBe("—")
    expect(valueText(["a", "b"])).toBe("a, b")
    expect(valueText({ max: 3 })).toBe('{"max":3}')
    expect(valueText(500)).toBe("500")
    expect(valueText(2000)).toBe("2,000")
  })
})

describe("states", () => {
  it("ErrorState gets a Retry button from onRetry", () => {
    const retry = vi.fn()
    render(<ErrorState title="Couldn’t load" message="502" onRetry={retry} />)
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
    expect(screen.getByRole("alert")).toHaveTextContent("502")
  })

  it("NoMatches is one line naming what is filtered", () => {
    render(<NoMatches what="jobs" />)
    expect(screen.getByText("No jobs match these filters.")).toBeInTheDocument()
  })
})

describe("ListTable", () => {
  type Row = { id: string; name: string }
  const columns: ListColumn<Row>[] = [
    { id: "name", header: "Name", sort: "name", cell: (r) => r.name },
    {
      id: "at",
      header: "When",
      sort: "at",
      sortFirst: "desc",
      cell: () => "x",
    },
  ]
  const rows = [{ id: "1", name: "alpha" }]

  it("cycles a server sort: first click per sortFirst, then flips", () => {
    const onSort = vi.fn()
    const { rerender } = render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        onSortChange={onSort}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(onSort).toHaveBeenLastCalledWith("name")
    fireEvent.click(screen.getByRole("button", { name: /When/ }))
    expect(onSort).toHaveBeenLastCalledWith("-at")
    rerender(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        sort="name"
        onSortChange={onSort}
      />
    )
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "ascending"
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(onSort).toHaveBeenLastCalledWith("-name")
  })

  it("shows the empty message without a header, and links whole rows", () => {
    const { rerender } = render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={[]}
        getRowId={(r) => r.id}
        empty="Nothing yet"
      />
    )
    expect(screen.queryByRole("columnheader")).toBeNull()
    expect(screen.getByText("Nothing yet")).toBeInTheDocument()
    rerender(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        rowHref={(r) => `/rows/${r.id}`}
        rowLabel={(r) => `Open ${r.name}`}
      />
    )
    expect(screen.getByRole("link", { name: "Open alpha" })).toHaveAttribute(
      "href",
      "/rows/1"
    )
  })
})

describe("Pager", () => {
  it("is hidden when everything fits and counts the range otherwise", () => {
    const noop = () => {}
    const { container, rerender } = render(
      <Pager
        total={3}
        offset={0}
        count={3}
        hasPrev={false}
        hasNext={false}
        onPrev={noop}
        onNext={noop}
      />
    )
    expect(container).toBeEmptyDOMElement()
    rerender(
      <Pager
        total={199}
        offset={50}
        count={50}
        hasPrev
        hasNext
        onPrev={noop}
        onNext={noop}
      />
    )
    expect(screen.getByRole("navigation")).toHaveTextContent("51–100 of 199")
  })
})

describe("OverflowList measuring", () => {
  const restore: (() => void)[] = []
  afterEach(() => restore.splice(0).forEach((undo) => undo()))

  /** Lay the probe out: `perLine` items per 24px line, each 40px wide; host 200px. */
  function fakeLayout(perLine: number) {
    const proto = HTMLElement.prototype
    const index = (el: HTMLElement) =>
      el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0
    const top = Object.getOwnPropertyDescriptor(proto, "offsetTop")
    const left = Object.getOwnPropertyDescriptor(proto, "offsetLeft")
    const rect = proto.getBoundingClientRect
    Object.defineProperty(proto, "offsetTop", {
      configurable: true,
      get(this: HTMLElement) {
        return Math.floor(index(this) / perLine) * 24
      },
    })
    Object.defineProperty(proto, "offsetLeft", {
      configurable: true,
      get(this: HTMLElement) {
        return (index(this) % perLine) * 44
      },
    })
    proto.getBoundingClientRect = function (this: HTMLElement) {
      const width = this.dataset.slot === "overflow-wrap" ? 200 : 40
      return {
        width,
        height: 24,
        top: 0,
        left: 0,
        right: width,
        bottom: 24,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }
    }
    restore.push(() => {
      if (top) Object.defineProperty(proto, "offsetTop", top)
      if (left) Object.defineProperty(proto, "offsetLeft", left)
      proto.getBoundingClientRect = rect
    })
  }

  const tags = (n: number) =>
    Array.from({ length: n }, (_, i) => <span key={`t${i}`}>tag {i}</span>)

  const visible = () =>
    Array.from(document.querySelectorAll("[data-slot=overflow-list] > li")).map(
      (li) => li.textContent
    )

  it("shows everything when it fits in the allowed lines", () => {
    fakeLayout(4)
    render(<OverflowList noun="tags">{tags(6)}</OverflowList>)
    expect(visible()).toHaveLength(6)
    expect(screen.queryByRole("button", { name: /more/ })).toBeNull()
  })

  it("folds what wraps past `lines` and keeps room for +N more", () => {
    fakeLayout(4)
    render(<OverflowList noun="tags">{tags(12)}</OverflowList>)
    // 8 on two lines; the 8th (x=132+40) leaves no room for the 40px button
    // in 199px with the 4px gap, so it gives way: 7 shown, "+5 more".
    expect(visible().slice(0, -1)).toHaveLength(7)
    expect(screen.getByText("+5 more")).toBeInTheDocument()
  })

  it("falls back to `max` when layout can't be measured (no wrapping seen)", () => {
    // jsdom's own layout: every box at 0,0 with no width, one line.
    render(
      <OverflowList noun="tags" max={3}>
        {tags(6)}
      </OverflowList>
    )
    expect(visible().slice(0, -1)).toHaveLength(3)
    expect(screen.getByText("+3 more")).toBeInTheDocument()
  })

  it("never folds a single item behind a button (max + 1 shows all)", () => {
    render(
      <OverflowList noun="tags" max={3}>
        {tags(4)}
      </OverflowList>
    )
    expect(visible()).toHaveLength(4)
  })
})

describe("web interface guidelines", () => {
  it("formats numbers through lib/format, not toLocaleString", () => {
    render(<Meter label="Sessions" value={12840} max={20000} />)
    expect(screen.getByRole("meter")).toHaveAttribute(
      "aria-valuetext",
      "12,840 of 20,000"
    )
    render(<Delta value={0.5} baseline={4} />)
    // U+2212 minus, from the kit formatter.
    expect(screen.getByText("−87.5% vs median")).toBeInTheDocument()
    render(<Delta value={50000} baseline={2} />)
    expect(screen.getByText("25,000× median")).toBeInTheDocument()
    render(
      <BulkBar count={1200} onClear={() => {}}>
        {null}
      </BulkBar>
    )
    expect(screen.getByRole("status")).toHaveTextContent("1,200 rows selected")
  })

  it("loading labels end with an ellipsis; a spinner inside a live region is hidden", () => {
    render(<Spinner />)
    expect(screen.getByRole("status")).toHaveAccessibleName("Loading…")
    cleanup()
    render(<LoadingState label="Loading probes…" />)
    const region = screen.getByRole("status")
    expect(region).toHaveTextContent("Loading probes…")
    expect(region.querySelector("[data-slot=spinner]")).toHaveAttribute(
      "aria-hidden",
      "true"
    )
  })

  it("Freshness keeps its refresh button focusable while refreshing", () => {
    render(<Freshness updatedAt={null} loading onRefresh={() => {}} />)
    const button = screen.getByRole("button", { name: "Refresh now" })
    expect(button).toHaveAttribute("aria-disabled", "true")
    expect(button).not.toHaveAttribute("disabled")
  })

  it("mono titles and chip names are never machine-translated", () => {
    render(<PageHeader title="ams-edge-01" mono />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute(
      "translate",
      "no"
    )
  })
})
