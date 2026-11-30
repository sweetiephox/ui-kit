"use client"

import { ServerIcon } from "lucide-react"

import { usePaletteSearch } from "@/hooks/use-commands"
import { demoApi } from "@/lib/demo-api"
import { NODE_STATUS, regionLabel } from "@/lib/demo-data"

/**
 * ⌘K finds nodes from every page of the panel: the palette's entity search
 * (usePaletteSearch), over the same list endpoint the Nodes page uses, so a
 * `*` pattern works here too. Mounted once by the panel's layout.
 */
export function NodeSearch() {
  usePaletteSearch({
    id: "nodes",
    name: "Nodes",
    icon: <ServerIcon aria-hidden />,
    search: async (q, signal) => {
      const page = await demoApi.nodes({ q, limit: "8" }, { signal })
      return page.items.map((node) => ({
        id: node.name,
        label: node.name,
        href: `/demo/nodes/${encodeURIComponent(node.name)}`,
        detail: `${NODE_STATUS[node.state].label} · ${regionLabel(node.region)}`,
        keywords: [node.address, ...node.tags],
      }))
    },
    listHref: (q) => `/demo/nodes?q=${encodeURIComponent(q)}`,
  })
  return null
}
