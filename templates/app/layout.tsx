import type { Metadata, Viewport } from "next"
import { headers } from "next/headers"
import { CSPProvider } from "@base-ui/react/csp-provider"
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
// The panel's own CSS, layered after the kit's (globals.css imports kit.css).
import "./panel.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { NONCE_HEADER } from "@/lib/csp"
import { cn } from "@/lib/utils"
import { kitConfig } from "@/kit.config"

// The kit's root layout. Toaster must be mounted, or toast.add() (used by
// CopyButton, row actions, settings) shows nothing. Cyrillic is loaded:
// names and notes are often in Russian.
const fontSans = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
})
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: {
    default: kitConfig.productName,
    template: `%s · ${kitConfig.productName}`,
  },
  description: kitConfig.description,
}

// The browser chrome (mobile address bar, PWA title bar) matches the page:
// globals.css --background, light oklch(1 0 0) and dark oklch(0.145 0 0).
// A meta tag can't read a CSS variable, so these are its sRGB values; it
// follows the system scheme, which is the theme's default.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The CSP nonce for next-themes\' inline no-flash script (lib/csp.ts).
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontSans.variable,
        fontMono.variable,
        "font-sans"
      )}
    >
      <body>
        {/* Base UI's inline <style>/<script> (the slider's pre-hydration
            script) get the request's nonce too (lib/csp.ts). */}
        <CSPProvider nonce={nonce}>
          <ThemeProvider nonce={nonce}>
            <TooltipProvider>
              <Toaster>{children}</Toaster>
            </TooltipProvider>
          </ThemeProvider>
        </CSPProvider>
      </body>
    </html>
  )
}
