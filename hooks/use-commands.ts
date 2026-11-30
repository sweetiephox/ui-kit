"use client"

import { useEffect, useRef } from "react"

import {
  registerCommands,
  registerPaletteSearch,
  type Command,
  type PaletteSearch,
} from "@/lib/commands"

/**
 * Registers a page's commands with the command palette while the calling
 * component is mounted, and removes them on unmount.
 *
 *   useCommands([
 *     { id: "nodes:probe-down", label: "Probe every down node",
 *       icon: <PlayIcon />, run: () => runFailed() },
 *     { id: "nodes:new", label: "Enrol a node", href: "/nodes/new" },
 *   ])
 *
 * Pass a fresh array every render if that is easiest: commands re-register
 * only when an id, label, group, keyword, shortcut or href changes, and
 * `run` always calls the latest closure.
 */
export function useCommands(commands: readonly Command[]) {
  const latest = useRef(commands)
  useEffect(() => {
    latest.current = commands
  })
  const signature = commands
    .map((c) =>
      [c.id, c.label, c.group, c.href, c.shortcut, c.keywords?.join(" ")].join(
        "\u0001"
      )
    )
    .join("\u0002")

  useEffect(() => {
    const stable: Command[] = latest.current.map((command) =>
      command.href !== undefined
        ? command
        : {
            ...command,
            run: () => latest.current.find((c) => c.id === command.id)?.run?.(),
          }
    )
    return registerCommands(stable)
    // `signature` stands for the commands' identity; `run` is read late.
  }, [signature])
}

/**
 * Plugs an entity search into the command palette while the calling
 * component is mounted (mount it in the panel's layout to search from every
 * page). `search` is read late, so an inline function is fine.
 *
 *   usePaletteSearch({
 *     id: "nodes",
 *     name: "Nodes",
 *     icon: <ServerIcon />,
 *     search: async (q, signal) =>
 *       (await api.nodes({ q, limit: "8" }, { signal })).items.map((n) => ({
 *         id: n.name, label: n.name, href: `/nodes/${n.name}`, detail: n.state,
 *       })),
 *     listHref: (q) => `/nodes?q=${encodeURIComponent(q)}`,
 *   })
 */
export function usePaletteSearch(source: PaletteSearch) {
  const latest = useRef(source)
  useEffect(() => {
    latest.current = source
  })
  const { id, name, minLength } = source
  const hasList = source.listHref !== undefined
  useEffect(
    () =>
      registerPaletteSearch({
        id,
        name,
        minLength,
        icon: latest.current.icon,
        search: (query, signal) => latest.current.search(query, signal),
        listHref: hasList
          ? (query) => latest.current.listHref?.(query) ?? ""
          : undefined,
      }),
    [id, name, minLength, hasList]
  )
}
