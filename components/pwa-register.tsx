"use client"

import { useEffect } from "react"

/** Registers the offline service worker in production builds only. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Registration is best-effort: the app works online without it.
    })
  }, [])

  return null
}
