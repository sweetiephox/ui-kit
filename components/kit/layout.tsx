import { cn } from "@/lib/utils"

/*
 * Layout primitives (DESIGN.md §5 One scroller per band,
 * Side by side).
 *
 * - The PAGE scrolls (`#main`), nothing else in the same horizontal band.
 *   Two regions next to each other never both scroll; an aside never has its
 *   own `overflow-y-auto` / `max-h`. A long list goes below, into a tab, a
 *   Sheet or a `ShowAllButton` / `FadeScroll` that is the ONLY scroller of
 *   its band.
 * - Widgets side by side share a height (they stretch) and divide the width
 *   deliberately; a short widget next to a tall one is stacked, reflowed or
 *   moved into the header stats instead of leaving a hole.
 */

const ASIDE_WIDTH = {
  sm: "lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]",
  // Fluid (a fixed 416px aside left a 495px form at 1280): the
  // editing column gets the width, the status column its share.
  md: "lg:grid-cols-[minmax(0,1fr)_minmax(18rem,30%)]",
  lg: "lg:grid-cols-[minmax(0,1fr)_minmax(22rem,36%)]",
  half: "lg:grid-cols-2",
} as const

/**
 * Main column + an aside on the right from `lg` (stacked below it under
 * `lg`, aside after main). The aside is `sticky` (top-4) so a short summary
 * stays in view while the main column scrolls with the PAGE; it never
 * scrolls on its own. Set `sticky={false}` for an aside that may be taller
 * than the window (a list): then it just sits beside main and scrolls with
 * the page. `asideFirst` puts it above main on phones (a status summary).
 *
 *   <MainAside aside={<LiveStatus … />}>
 *     <EditForm … />
 *   </MainAside>
 */
/** THE sticky offset for every aside / TOC that stays in view (one value app-wide). */
export const STICKY_TOP = "lg:top-4"

export function MainAside({
  children,
  aside,
  width = "md",
  sticky = true,
  asideFirst = false,
  label,
  className,
}: {
  children: React.ReactNode
  aside: React.ReactNode
  /** Aside column: sm 18/20rem, md 30% (min 18rem), lg 36% (min 22rem), half = two equal columns. */
  width?: keyof typeof ASIDE_WIDTH
  /** Sticky from lg (a short summary). Off for an aside longer than the window. */
  sticky?: boolean
  /** On phones show the aside above main. */
  asideFirst?: boolean
  /** Accessible name of the aside landmark. */
  label?: string
  className?: string
}) {
  return (
    <div
      data-slot="main-aside"
      className={cn(
        "grid min-w-0 items-start gap-8 lg:gap-6 xl:gap-8",
        ASIDE_WIDTH[width],
        className
      )}
    >
      <div className={cn("grid min-w-0 gap-8", asideFirst && "max-lg:order-2")}>
        {children}
      </div>
      <aside
        aria-label={label}
        className={cn(
          "grid min-w-0 gap-6",
          sticky && cn("lg:sticky", STICKY_TOP),
          asideFirst && "max-lg:order-1"
        )}
      >
        {aside}
      </aside>
    </div>
  )
}

const MIN_WIDTH = {
  "16rem": "[--card-min:16rem]",
  "20rem": "[--card-min:20rem]",
  "24rem": "[--card-min:24rem]",
  "28rem": "[--card-min:28rem]",
} as const

/**
 * Cards side by side that share a row's height (they stretch: a Card inside
 * fills its cell) and reflow by width, never one tall card next to a short
 * one with a hole under it. `min` is the narrowest a card may get before
 * the grid drops a column; `cols` caps the columns. The cards' own content
 * decides the height; put the longer, list-like card LAST so a reflow puts
 * it at the bottom.
 *
 * CardGrids stacked one after another read as one grid: the second pulls up
 * so rows are 24px apart, as the cards beside each other are (not the
 * page's 32px section gap).
 *
 *   <CardGrid min="20rem" cols={3}>
 *     <Card>…</Card><Card>…</Card><Card>…</Card>
 *   </CardGrid>
 */
export function CardGrid({
  children,
  min = "20rem",
  cols = 3,
  className,
}: {
  children: React.ReactNode
  min?: keyof typeof MIN_WIDTH
  cols?: 2 | 3 | 4
  className?: string
}) {
  return (
    <div
      data-slot="card-grid"
      className={cn(
        "grid min-w-0 items-stretch gap-6 *:min-w-0 [[data-slot=card-grid]+&]:-mt-2",
        MIN_WIDTH[min],
        // auto-fit with a cap: max(min, (100% - gaps) / cols) per column.
        cols === 2 &&
          "grid-cols-[repeat(auto-fit,minmax(min(100%,max(var(--card-min),calc((100%-1.5rem)/2))),1fr))]",
        cols === 3 &&
          "grid-cols-[repeat(auto-fit,minmax(min(100%,max(var(--card-min),calc((100%-3rem)/3))),1fr))]",
        cols === 4 &&
          "grid-cols-[repeat(auto-fit,minmax(min(100%,max(var(--card-min),calc((100%-4.5rem)/4))),1fr))]",
        className
      )}
    >
      {children}
    </div>
  )
}
