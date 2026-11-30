import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"

/** Reads the kit's extra icon sets (assets/icons) for the docs. */
const ROOT = () =>
  path.join(/*turbopackIgnore: true*/ process.cwd(), "assets/icons")

export type IconSet = {
  name: string
  source: string
  license: string
  style: string
  count: number
}

export async function readIconSets(): Promise<IconSet[]> {
  const manifest = JSON.parse(
    await readFile(path.join(ROOT(), "manifest.json"), "utf8")
  ) as {
    sets: Record<string, Omit<IconSet, "name" | "count">>
    icons: Record<string, Record<string, string[]>>
  }
  return Object.entries(manifest.sets).map(([name, set]) => ({
    name,
    ...set,
    count: Object.keys(manifest.icons[name] ?? {}).length,
  }))
}

/** One icon's markup, for showing samples. Only files from our own vetted set. */
export async function readIcon(set: string, name: string): Promise<string> {
  if (!/^[a-z0-9-]+$/.test(set) || !/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`bad icon ref ${set}/${name}`)
  }
  // Not traced: the regexes above already confine the path to assets/icons,
  // and a traced join would match every SVG in the tree (Turbopack warns).
  const file = path.join(/* turbopackIgnore: true */ ROOT(), set, `${name}.svg`)
  return (await readFile(/* turbopackIgnore: true */ file, "utf8")).trim()
}
