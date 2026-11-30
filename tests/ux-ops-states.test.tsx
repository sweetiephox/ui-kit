import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), prefetch: vi.fn() }),
}))

const linkProps: Record<string, unknown>[] = []
vi.mock("next/link", () => ({
  default: ({
    href,
    prefetch,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string
    prefetch?: boolean | null
  }) => {
    linkProps.push({ href, prefetch })
    return (
      // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
      <a href={href} data-prefetch={String(prefetch)} {...rest} />
    )
  },
}))

import DemoError from "@/app/demo/(panel)/error"
import PanelError from "@/templates/app/(panel)/error"
import { BarStrip, type Bar } from "@/components/kit/bar-strip"
import { EntityChip } from "@/components/kit/entity-chip"
import { Freshness } from "@/components/kit/freshness"
import { IntentLink, RowLink } from "@/components/kit/row-link"
import { ErrorState } from "@/components/kit/states"
import { ApiError, BACKEND_DOWN, describeError } from "@/lib/api"
import { ServerIcon } from "lucide-react"

beforeEach(() => {
  refresh.mockReset()
  linkProps.length = 0
})
afterEach(() => vi.useRealTimers())

/** What Next hands error.tsx for a Server Component that threw in production. */
function serverError(digest = "3244499291") {
  const error = new Error(
    "Minified React error #441; visit https://react.dev/errors/441 for the full message"
  ) as Error & { digest: string }
  error.digest = digest
  return error
}

describe("describeError", () => {
  it("says the backend is down for an outage, a 5xx or a server render", () => {
    expect(describeError(new ApiError(0, "Could not reach the server."))).toBe(
      BACKEND_DOWN
    )
    expect(
      describeError(new ApiError(502, "The backend is unreachable."))
    ).toBe(BACKEND_DOWN)
    expect(describeError(serverError())).toBe(BACKEND_DOWN)
  })

  it("keeps the backend's own words for an answer it gave", () => {
    expect(describeError(new ApiError(409, "lon-edge-02 is down."))).toBe(
      "lon-edge-02 is down."
    )
    expect(describeError(new ApiError(408, "x"))).toMatch(/took too long/)
  })

  it("never shows a framework's or a bug's own message", () => {
    for (const thrown of [
      serverError(),
      new TypeError("x is undefined"),
      "boom",
      null,
    ])
      expect(describeError(thrown)).not.toMatch(/Minified|undefined|boom/)
  })
})

describe("ErrorState", () => {
  it("describes `error`, shows the reference, and spins Retry while retrying", () => {
    const onRetry = vi.fn()
    const { rerender } = render(
      <ErrorState
        title="Couldn’t load this page"
        error={serverError()}
        reference="3244499291"
        onRetry={onRetry}
      />
    )
    expect(screen.getByRole("alert")).toHaveTextContent(BACKEND_DOWN)
    expect(screen.getByRole("alert")).toHaveTextContent("Reference 3244499291")
    expect(screen.getByRole("alert")).not.toHaveTextContent("Minified")
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    rerender(<ErrorState title="t" message="m" onRetry={onRetry} retrying />)
    const button = screen.getByRole("button", { name: "Retrying…" })
    expect(button).toHaveAttribute("aria-disabled", "true")
  })
})

describe("the panel's error.tsx", () => {
  it.each([
    ["template", PanelError],
    ["demo", DemoError],
  ])(
    "%s: plain copy, the digest, and a Retry that refetches",
    (_, Boundary) => {
      const reset = vi.fn()
      render(<Boundary error={serverError("42")} reset={reset} />)
      const alert = screen.getByRole("alert")
      expect(alert).toHaveTextContent(BACKEND_DOWN)
      expect(alert).toHaveTextContent("Reference 42")
      expect(alert).not.toHaveTextContent("Minified")
      fireEvent.click(screen.getByRole("button", { name: "Retry" }))
      expect(refresh).toHaveBeenCalledTimes(1)
      expect(reset).toHaveBeenCalledTimes(1)
    }
  )

  it("survives a thrown value that isn't an Error", () => {
    render(<PanelError error={undefined} reset={() => {}} />)
    expect(screen.getByRole("alert")).not.toHaveTextContent("Reference")
  })
})

describe("Freshness error state", () => {
  it("says the update failed and how old the data is", () => {
    vi.useFakeTimers({ now: new Date("2026-11-21T12:00:00Z") })
    const updatedAt = Date.now() - 125_000
    const { rerender } = render(
      <Freshness updatedAt={updatedAt} error="x" onRefresh={() => {}} />
    )
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByText("update failed · 2m old")).toBeInTheDocument()
    rerender(<Freshness updatedAt={null} error="x" onRefresh={() => {}} />)
    expect(screen.getByText("unavailable")).toBeInTheDocument()
    rerender(<Freshness updatedAt={updatedAt} onRefresh={() => {}} />)
    expect(screen.getByText("updated 2m ago")).toBeInTheDocument()
  })
})

describe("BarStrip", () => {
  const bars: Bar[] = [
    { key: "1", value: 40, tone: "ok", label: "10:00 · 40 ms · passed" },
    {
      key: "2",
      value: null,
      tone: "danger",
      label: "10:10 · no answer · failed",
    },
    { key: "3", value: null, tone: "neutral", label: "10:20 · skipped" },
    { key: "4", value: 80, tone: "warn", label: "10:30 · 80 ms · slow" },
  ]

  it("draws a failed bar with no value at full height", () => {
    render(<BarStrip title="Latency" noun="probes" bars={bars} />)
    const failed = screen.getByRole("radio", { name: /failed/ })
    const bar = failed.nextElementSibling as HTMLElement
    expect(bar.style.height).toBe("100%")
    const skipped = screen.getByRole("radio", { name: /skipped/ })
    expect((skipped.nextElementSibling as HTMLElement).style.height).toBe("2px")
  })

  it("is one radio group: one Tab stop, the newest bar selected and read out", () => {
    render(<BarStrip title="Latency" noun="probes" bars={bars} />)
    const group = screen.getByRole("radiogroup", { name: "Latency" })
    const radios = screen.getAllByRole("radio")
    expect(radios).toHaveLength(4)
    expect(new Set(radios.map((r) => r.getAttribute("name"))).size).toBe(1)
    expect(radios[3]).toBeChecked()
    // Every bar has a visible readout line (CSS shows the selected one).
    expect(group).toHaveTextContent("10:10 · no answer · failed")
    fireEvent.click(radios[1])
    expect(radios[1]).toBeChecked()
  })
})

describe("prefetch on intent", () => {
  it("IntentLink prefetches only after hover or focus", () => {
    // eslint-disable-next-line no-restricted-syntax -- the test renders the link primitive itself
    render(<IntentLink href="/x">x</IntentLink>)
    const link = screen.getByRole("link")
    expect(link).toHaveAttribute("data-prefetch", "false")
    fireEvent.mouseEnter(link)
    expect(link).toHaveAttribute("data-prefetch", "null")
  })

  it("RowLink and EntityChip don't prefetch on sight", () => {
    render(
      <>
        <RowLink href="/nodes/a" label="Open a" />
        <EntityChip href="/nodes/b" icon={ServerIcon}>
          b
        </EntityChip>
      </>
    )
    const [row, chip] = screen.getAllByRole("link")
    expect(row).toHaveAttribute("data-prefetch", "false")
    expect(chip).toHaveAttribute("data-prefetch", "false")
    fireEvent.focus(row)
    expect(row).toHaveAttribute("data-prefetch", "null")
  })
})
