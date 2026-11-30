"use client"

import { useState } from "react"
import { PlayIcon, PlusIcon, SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { toast } from "@/components/ui/toast"
import { useCommands } from "@/hooks/use-commands"
import { openCommandPalette } from "@/lib/commands"

/**
 * A page adds its own commands to the shell's palette (`AppShell
 * commandPalette`) while it is mounted. Open it with ⌘K / Ctrl+K and type
 * "probe": these two are listed under "Example".
 */
export function CommandPaletteExample() {
  const [runs, setRuns] = useState(0)
  useCommands([
    {
      id: "example:probe-down",
      label: "Probe every down node",
      group: "Example",
      keywords: ["retry", "start"],
      icon: <PlayIcon aria-hidden />,
      run: () => {
        setRuns((n) => n + 1)
        toast.add({ title: "Probes started", description: "3 nodes" })
      },
    },
    {
      id: "example:new",
      label: "Enrol a node",
      group: "Example",
      icon: <PlusIcon aria-hidden />,
      href: "/demo/nodes/new",
    },
  ])

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Button variant="outline" size="sm" onClick={openCommandPalette}>
        <SearchIcon data-icon="inline-start" aria-hidden />
        Open the palette
      </Button>
      <span className="text-muted-foreground">
        or press{" "}
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>{" "}
        · ran {runs} {runs === 1 ? "time" : "times"}
      </span>
    </div>
  )
}
