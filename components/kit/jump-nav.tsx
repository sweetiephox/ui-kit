import { HashIcon } from "lucide-react"

import { FILTER_CHIP, FILTER_CHIP_IDLE } from "@/components/kit/filter-chips"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * One in-page section jump ("# Health"): a filter-style pill with a leading
 * #, so it never reads as an EntityChip (which leaves the page and ends in
 * an arrow). DESIGN.md §2.
 */
export function JumpChip({ id, title }: { id: string; title: string }) {
  return (
    <Button
      variant="outline"
      nativeButton={false}
      className={cn(FILTER_CHIP, FILTER_CHIP_IDLE, "h-7 px-2.5")}
      render={<a href={`#${id}`} />}
    >
      <HashIcon className="size-3" aria-hidden />
      {title}
    </Button>
  )
}

/** A row of in-page jumps (System, Docs). `listClassName` lays out the list. */
export function JumpNav({
  label,
  items,
  className,
  listClassName,
}: {
  label: string
  items: readonly { id: string; title: string }[]
  className?: string
  listClassName?: string
}) {
  return (
    <nav aria-label={label} className={className}>
      <ul className={cn("flex flex-wrap gap-1", listClassName)}>
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <JumpChip id={item.id} title={item.title} />
          </li>
        ))}
      </ul>
    </nav>
  )
}
