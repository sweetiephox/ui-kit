import { createElement, type ComponentType, type SVGProps } from "react"
import { ImageResponse } from "next/og"

import { kitConfig } from "@/kit.config"

/**
 * The panel's mark as an image (app/icon.tsx, app/apple-icon.tsx): the
 * sidebar's amber tile with `kitConfig.icon`, so the browser tab shows the
 * same mark as the sidebar header. At favicon size the glyph is larger than in
 * the sidebar (about 72% of the tile, not 56%) and a little bolder, so it
 * still reads at 16px.
 *
 * Plain colours, not tokens: the image is rendered outside the page, where CSS
 * variables don't exist. They are the light theme's --primary and
 * --primary-foreground (app/globals.css); change them together.
 */
const TILE = "#fdc700"
const GLYPH = "#733e0a"

type Glyph = ComponentType<
  SVGProps<SVGSVGElement> & { color?: string; strokeWidth?: number }
>

export function brandMark(
  size: number,
  { rounded = true }: { rounded?: boolean } = {}
) {
  const glyph = Math.round(size * 0.72)
  const node = lucideShapes(kitConfig.icon)
  // ProductIcon is typed for the sidebar (className only); bin/icon components
  // take SVG props too and render here as they are.
  const Icon = kitConfig.icon as unknown as Glyph
  const mark = node ? (
    // A lucide icon's component is client code, which a server image can't
    // call: draw its shapes into a plain <svg> instead.
    <svg
      width={glyph}
      height={glyph}
      viewBox="0 0 24 24"
      fill="none"
      stroke={GLYPH}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {node.map(([tag, attrs], i) => {
        const { key: _key, ...rest } = attrs
        void _key
        return createElement(tag, { ...rest, key: i })
      })}
    </svg>
  ) : (
    <Icon width={glyph} height={glyph} color={GLYPH} strokeWidth={2.4} />
  )
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: TILE,
        color: GLYPH,
        // The sidebar tile's 10px on 32px; iOS rounds the apple icon itself.
        borderRadius: rounded ? Math.round(size * 0.3125) : 0,
      }}
    >
      {mark}
    </div>,
    { width: size, height: size }
  )
}

type Shape = [string, Record<string, string>]

/**
 * A lucide icon's shapes: its component is a forwardRef whose render passes
 * `icon.node` to lucide's (client) Icon, so calling render on the server gives
 * the data without running client code. null for anything else.
 */
function lucideShapes(icon: unknown): Shape[] | null {
  const render = (icon as { render?: unknown }).render
  if (typeof render !== "function") return null
  try {
    const element = render({}, null) as {
      props?: { icon?: { node?: Shape[] } }
    }
    return element?.props?.icon?.node ?? null
  } catch {
    return null
  }
}
