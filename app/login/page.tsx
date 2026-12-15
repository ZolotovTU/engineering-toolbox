"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToolPanel } from "@/components/tool-panel"
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase"

type Status = "idle" | "sending" | "error"

export default function LoginPage() {
  const router = useRouter()
  const configured = isSupabaseConfigured()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const [message, setMessage] = useState<string | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === "sending") return

    const trimmed = email.trim()
    if (!trimmed || !/^\S+@\S+\.\S+$/.test(trimmed)) {
      setStatus("error")
      setMessage("Введите корректный email.")
      return
    }
    if (!password) {
      setStatus("error")
      setMessage("Введите пароль.")
      return
    }

    setStatus("sending")
    setMessage(null)

    try {
      const { error } = await getSupabase().auth.signInWithPassword({
        email: trimmed,
        password,
      })

      if (error) {
        setStatus("error")
        const raw = (error.message ?? "").toLowerCase()
        if (raw.includes("invalid login credentials")) {
          setMessage("Неверный email или пароль.")
        } else if (
          raw.includes("fetch") ||
          raw.includes("network") ||
          raw.includes("timeout")
        ) {
          setMessage(
            "Нет связи с сервисом входа. Проверьте сеть и попробуйте ещё раз."
          )
        } else {
          setMessage("Не удалось войти. Попробуйте ещё раз.")
        }
        return
      }
    } catch {
      setStatus("error")
      setMessage(
        "Нет связи с сервисом входа. Проверьте сеть и попробуйте ещё раз."
      )
      return
    }

    router.replace("/schematic")
  }

  return (
    <main className="mx-auto w-full max-w-md p-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 rounded-sm py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        На главную
      </Link>

      <h1 className="font-mono text-lg font-medium tracking-tight">
        Вход в PROBE
      </h1>
      <p className="mt-1 mb-4 font-mono text-[0.65rem] text-foreground/80">
        проверка электрических схем · облако
      </p>

      {!configured ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-destructive"
        >
          Не заданы NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY.
          Скопируйте значения из backend/.env в .env.local и перезапустите
          dev-сервер.
        </p>
      ) : (
        <ToolPanel index="01" title="Учётная запись">
          <form className="flex flex-col gap-3" onSubmit={submit} noValidate>

            <label className="flex flex-col gap-1">
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                email
              </span>
              <Input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-8 font-mono text-sm"
                aria-label="Email"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                пароль
              </span>
              <Input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-8 font-mono text-sm"
                aria-label="Пароль"
              />
            </label>

            {message ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-foreground"
              >
                {message}
              </p>
            ) : null}

            <Button type="submit" disabled={status === "sending"}>
              {status === "sending" ? "Входим…" : "Войти"}
            </Button>
          </form>
        </ToolPanel>
      )}
    </main>
  )
}
