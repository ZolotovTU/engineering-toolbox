"use client"

import { useEffect, useState } from "react"
import type { Session } from "@supabase/supabase-js"

import { getSupabase, isSupabaseConfigured } from "@/lib/supabase"

/**
 * Current Supabase session in the browser. `ready` is false until the first
 * session read resolves, so the UI does not flash the sign-in screen.
 */
export function useSession() {
  const configured = isSupabaseConfigured()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!configured)

  useEffect(() => {
    if (!configured) return
    const supabase = getSupabase()
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setReady(true)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setReady(true)
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [configured])

  return { session, ready, configured }
}
