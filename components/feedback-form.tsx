"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToolPanel } from "@/components/tool-panel"

const KINDS = [
  { value: "bug", label: "Баг" },
  { value: "idea", label: "Идея" },
  { value: "question", label: "Вопрос" },
] as const

type Kind = (typeof KINDS)[number]["value"]
type Status = "idle" | "sending" | "ok" | "error"

const MIN_MESSAGE = 10
const MAX_MESSAGE = 2000

/** Feedback form: client validation, one POST, explicit success state. */
export function FeedbackForm() {
  const [kind, setKind] = useState<Kind>("bug")
  const [message, setMessage] = useState("")
  const [contact, setContact] = useState("")
  const [website, setWebsite] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const thanksRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (status === "ok") thanksRef.current?.focus()
  }, [status])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = message.trim()
    if (trimmed.length < MIN_MESSAGE) {
      setFieldError(`Опишите в ${MIN_MESSAGE}–${MAX_MESSAGE} символах`)
      return
    }
    if (trimmed.length > MAX_MESSAGE) {
      setFieldError(`Сообщение длиннее ${MAX_MESSAGE} символов`)
      return
    }
    setFieldError(null)
    setError(null)
    setStatus("sending")

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, message: trimmed, contact, website }),
      })
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean
        error?: string
      } | null
      if (response.ok && data?.ok) {
        setStatus("ok")
        setMessage("")
        setContact("")
        return
      }
      setError(
        data?.error ?? "Не удалось отправить сообщение. Попробуйте ещё раз."
      )
      setStatus("error")
    } catch {
      setError("Нет связи с сервером. Проверьте сеть и попробуйте ещё раз.")
      setStatus("error")
    }
  }

  if (status === "ok") {
    return (
      <ToolPanel index="01" title="Сообщение">
        <div className="flex flex-col items-start gap-3 py-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <Check className="size-5" />
          </span>
          <h2
            ref={thanksRef}
            tabIndex={-1}
            className="font-mono text-base font-medium tracking-tight outline-none"
          >
            Спасибо, сообщение отправлено
          </h2>
          <p className="text-sm text-muted-foreground">
            Отвечу на указанный контакт. Если нужно срочно — продублируйте
            ссылку на расчёт в сообщении.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStatus("idle")
              setKind("bug")
            }}
          >
            Отправить ещё
          </Button>
        </div>
      </ToolPanel>
    )
  }

  const sending = status === "sending"

  return (
    <ToolPanel index="01" title="Сообщение">
      <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            тип обращения
          </span>
          <select
            className="h-8 w-full rounded-md border border-input bg-transparent px-2 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
            disabled={sending}
          >
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            сообщение · {MIN_MESSAGE}–{MAX_MESSAGE} символов
          </span>
          <Textarea
            rows={5}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value)
              if (fieldError) setFieldError(null)
            }}
            spellCheck={false}
            disabled={sending}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "feedback-message-error" : undefined}
            placeholder="Что не сработало, на какой странице, что ожидали увидеть"
          />
        </label>
        {fieldError && (
          <p
            id="feedback-message-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {fieldError}
          </p>
        )}

        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            контакт · необязательно
          </span>
          <Input
            className="h-8"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            disabled={sending}
            placeholder="Telegram или e-mail для ответа"
          />
        </label>

        {/* Honeypot: hidden from people, filled by bots. */}
        <div aria-hidden className="hidden">
          <label>
            Не заполняйте это поле
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={sending} aria-busy={sending}>
            <Send />
            {sending ? "Отправка…" : "Отправить"}
          </Button>
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            без рассылок · только ответ на сообщение
          </span>
        </div>
      </form>
    </ToolPanel>
  )
}
