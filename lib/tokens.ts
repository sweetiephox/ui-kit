import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"

export type Token = { name: string; light: string; dark: string }

/** Every `selector { … }` block in the file, merged: kit.css has several. */
function parseBlocks(css: string, selector: string): Map<string, string> {
  const values = new Map<string, string>()
  let from = 0
  for (;;) {
    const start = css.indexOf(`\n${selector} {`, from)
    if (start === -1) break
    const end = css.indexOf("\n}", start)
    for (const match of css.slice(start, end).matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      values.set(match[1], match[2].trim())
    }
    from = end
  }
  return values
}

/**
 * Reads the colour tokens straight out of app/globals.css (the preset) and
 * app/kit.css (the kit's tones), so the colour page always shows what ships.
 */
export async function readTokens(): Promise<Map<string, Token>> {
  const read = (file: string) =>
    readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), file), "utf8")
  const css = (await read("app/globals.css")) + "\n" + (await read("app/kit.css"))
  const light = parseBlocks(css, ":root")
  const dark = parseBlocks(css, ".dark")
  const tokens = new Map<string, Token>()
  for (const [name, value] of light) {
    tokens.set(name, { name, light: value, dark: dark.get(name) ?? value })
  }
  return tokens
}
