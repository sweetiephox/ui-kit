import type { Metadata, Viewport } from "next"
import { headers } from "next/headers"
import { CSPProvider } from "@base-ui/react/csp-provider"
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
// The panel's own CSS, layered after the kit's (globals.css imports kit.css).
import "./panel.css"
import { ThemeColor } from "@/components/kit/theme-color"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { NONCE_HEADER } from "@/lib/csp"
import { themeColorTags } from "@/lib/theme-color"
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
// the system scheme's colour from the first paint (lib/theme-color.ts), and
// <ThemeColor> below follows a theme the reader picks over it.
export const viewport: Viewport = {
  themeColor: themeColorTags(),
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
            <ThemeColor />
            <TooltipProvider>
              <Toaster>{children}</Toaster>
            </TooltipProvider>
          </ThemeProvider>
        </CSPProvider>
      </body>
    </html>
  )
}
