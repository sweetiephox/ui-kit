import { brandMark } from "@/lib/brand-mark"

// The browser tab's icon: the sidebar's mark, from kit.config.ts `icon`.
export const size = { width: 64, height: 64 }
export const contentType = "image/png"

export default function Icon() {
  return brandMark(size.width)
}
