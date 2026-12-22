import type { MetadataRoute } from "next"

// Makes WeTrack installable. iPhone and iPad only allow push notifications to a site added to the Home Screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WeTrack",
    short_name: "WeTrack",
    description: "Development tasks, deadlines and releases — without the spreadsheet.",
    start_url: "/",
    display: "standalone",
    background_color: "#f0f0f0",
    theme_color: "#f0f0f0",
    icons: [
      { src: "/brand/wetrack/web/pwa-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/wetrack/web/pwa-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/wetrack/web/pwa-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/wetrack/web/pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/brand/wetrack/web/pwa-monochrome-512.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
  }
}
