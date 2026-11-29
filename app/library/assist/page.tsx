"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ExternalLink, Sparkles } from "lucide-react"

import { ToolPanel } from "@/components/tool-panel"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useSession } from "@/hooks/use-session"
import {
  api,
  ApiError,
  describeApiError,
  type AssistAnswer,
} from "@/lib/api"

const RETRY_DELAY_MS = 1500

async function requestAnswer(token: string, question: string) {
  try {
    return await api.assist(token, question)
  } catch (cause) {
    // A single provider timeout is common; retry once before showing an error.
    if (
      cause instanceof ApiError &&
      cause.status === 503 &&
      cause.code === "ai_unavailable"
    ) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
      return api.assist(token, question)
    }
    throw cause
  }
}

export default function AssistPage() {
  const { session, ready } = useSession()
  const token = session?.access_token ?? null

  const [question, setQuestion] = useState("")
  const [sending, setSending] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState<AssistAnswer | null>(null)
  const [meta, setMeta] = useState<string | null>(null)

  useEffect(() => {
    if (!sending) return
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [sending])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    if (!token) {
      setError("Сессия истекла — войдите заново.")
      return
    }
    if (question.trim().length < 3) {
      setError("Вопрос слишком короткий.")
      return
    }
    setSending(true)
    setSlow(false)
    setError(null)
    setAnswer(null)
    setMeta(null)
    try {
      const response = await requestAnswer(token, question.trim())
      setAnswer(response.data)
      setMeta(`${response.meta.model} · ${response.meta.latency_ms} мс`)
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setSending(false)
    }
  }

  if (!ready) {
    return (
      <main className="mx-auto w-full max-w-3xl p-6">
        <p className="font-mono text-xs text-muted-foreground">
          Проверяем сессию…
        </p>
      </main>
    )
  }

  if (!token) {
    return (
      <main className="mx-auto w-full max-w-3xl p-6">
        <p className="text-sm">Нужен вход.</p>
        <Link href="/login" className="font-mono text-xs underline">
          Войти
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <Link
        href="/library"
        className="mb-4 inline-flex items-center gap-1 rounded-sm font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        К библиотеке
      </Link>

      <h1 className="font-mono text-lg font-medium tracking-tight">
        Спросить по документации
      </h1>
      <p className="mt-1 mb-4 font-mono text-[0.65rem] text-muted-foreground">
        ответ только по загруженным выжимкам · с указанием источника
      </p>

      <div className="flex flex-col gap-4">
        <ToolPanel index="01" title="Вопрос">
          <form className="flex flex-col gap-2" onSubmit={submit}>
            <Textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Например: какие биты в GPIOx_CRL задают режим вывода?"
              className="min-h-20 font-mono text-sm"
              aria-label="Вопрос по документации"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" disabled={sending}>
                <Sparkles />
                {sending ? "Думаем…" : "Спросить"}
              </Button>
              {meta ? (
                <span className="font-mono text-[0.55rem] text-muted-foreground">
                  {meta}
                </span>
              ) : null}
              {sending && slow ? (
                <span className="font-mono text-[0.55rem] text-muted-foreground">
                  модель отвечает дольше обычного…
                </span>
              ) : null}
            </div>
          </form>
        </ToolPanel>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-destructive"
          >
            {error}
          </p>
        ) : null}

        {answer ? (
          <ToolPanel index="02" title="Ответ">
            <p className="text-sm">{answer.answer}</p>

            {answer.needs_clarification ? (
              <p className="font-mono text-[0.6rem] text-muted-foreground">
                уточните вопрос: в документации недостаточно данных
              </p>
            ) : null}

            {answer.citations.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">
                  источники
                </span>
                <ul className="flex flex-col gap-1">
                  {answer.citations.map((citation) => (
                    <li key={citation.chunk_id}>
                      <a
                        href={citation.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[0.65rem] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {citation.topic}
                        <span className="text-[0.55rem] opacity-70">
                          {citation.library_id}
                        </span>
                        <ExternalLink className="size-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="font-mono text-[0.6rem] text-muted-foreground">
                Подтверждённых источников нет — ответ не показывается как факт.
              </p>
            )}
          </ToolPanel>
        ) : null}
      </div>
    </main>
  )
}
