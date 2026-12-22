import type { NextConfig } from "next"

// standalone: the staging droplet runs .next/standalone/server.js (deploy/staging-release.sh).
// cacheComponents + partialPrefetching: links prefetch each route's shell (layout chrome and its
// loading.tsx), so a click paints at once and the signed-in data streams in.
const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Feedback screenshots go through a server action: several shrunk images per send.
  experimental: { agentUpgrade: "security", serverActions: { bodySizeLimit: "20mb" } },
  // The push service worker must never be served stale, or a fix to it waits for the browser's HTTP cache.
  async headers() {
    const day = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }]
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // public/ files are otherwise checked again on every visit. A changed one can take a day to show.
      { source: "/login/:file*", headers: day },
      { source: "/brand/:file*", headers: day },
    ]
  },
}

export default nextConfig
