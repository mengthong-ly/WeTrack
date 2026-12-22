"use client"

import { useEffect } from "react"

import { authClient } from "@/lib/auth-client"

// Keeps the sign-in alive: the auth route extends the session (once a day at most) and re-sends
// the cookie, which server renders can't do. On load and whenever the tab comes back into view.
export function SessionRefresh() {
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void authClient.getSession()
    }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [])
  return null
}
