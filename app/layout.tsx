import type { Metadata } from "next"
import { Suspense } from "react"

import "./fonts/fonts.css"
import "./globals.css"
import { AppBackground } from "@/components/app-background"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

export const metadata: Metadata = {
  title: { default: "WeTrack", template: "%s · WeTrack" },
  description: "Development tasks, deadlines and releases — without the spreadsheet.",
  icons: {
    icon: { url: "/brand/wetrack/web/favicon.svg", type: "image/svg+xml", sizes: "any" },
    apple: { url: "/brand/wetrack/web/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
  },
  // Opened from the Home Screen it runs full screen, which is what lets iOS deliver push.
  appleWebApp: { capable: true, title: "WeTrack", statusBarStyle: "default" },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="antialiased font-sans"
    >
      <head>
        <link rel="mask-icon" href="/icons/safari-pinned-tab.svg" color="#2360e6" />
      </head>
      <body>
        <ThemeProvider>
          {/* It reads the path, so it waits for it like any URL data. */}
          <Suspense>
            <AppBackground />
          </Suspense>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
