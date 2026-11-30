import { brandMark } from "@/lib/brand-mark"

// The home-screen icon: square, since iOS rounds it itself.
export const size = { width: 180, height: 180 }
export const contentType = "image/png"

export default function AppleIcon() {
  return brandMark(size.width, { rounded: false })
}
