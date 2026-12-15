"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, LogOut } from "lucide-react"

import { SchematicCheck } from "@/components/schematic/schematic-check"
import { Button, buttonVariants } from "@/components/ui/button"
import { useSession } from "@/hooks/use-session"
import { api, type Profile } from "@/lib/api"
import { getSupabase } from "@/lib/supabase"

export default function SchematicPage() {
  const router = useRouter()
  const { session, ready, configured } = useSession()
  const token = session?.access_token
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api
      .me(token, controller.signal)
      .then(setProfile)
      .catch(() => setProfile(null))
    return () => controller.abort()
  }, [token])

  async function signOut() {
    await getSupabase().auth.signOut()
    router.replace("/")
  }

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-sm py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" />
          На главную
        </Link>
        <Link
          href="/tools"
          className="inline-flex items-center rounded-sm py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Инструменты
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-lg font-medium tracking-tight">
            PROBE · Проверка схем
          </h1>
          <p className="mt-1 font-mono text-[0.65rem] text-muted-foreground">
            AI-проверка электрических схем · облако
          </p>
        </div>
        {session ? (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="font-mono text-[0.6rem] text-muted-foreground">
              {profile?.display_name ?? session.user.email}
            </span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut />
              Выйти
            </Button>
          </div>
        ) : null}
      </div>

      {!configured ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-foreground"
        >
          Не заданы NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY.
          Скопируйте их из backend/.env в .env.local и перезапустите dev-сервер.
        </p>
      ) : !ready ? (
        <p className="font-mono text-xs text-muted-foreground">
          Проверяем сессию…
        </p>
      ) : !session ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4">
          <p className="text-sm">
            Проверка схем доступна после входа.
          </p>
          <Link href="/login" className={buttonVariants({ size: "sm" })}>
            Войти
          </Link>
        </div>
      ) : (
        <SchematicCheck token={session.access_token} />
      )}
    </main>
  )
}
