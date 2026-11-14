"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ToolPanel } from "@/components/tool-panel"

/**
 * Web3Forms access key. The service is designed for client-side use, so the
 * key is public by definition; restrict allowed domains in the Web3Forms
 * dashboard instead of hiding it.
 */
const WEB3FORMS_KEY = "66f10bef-fa12-4cc3-b43b-00e10b043b34"
const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit"

/** Fallback channel when the form service is unreachable from the network. */
const FEEDBACK_EMAIL = "timorfiuz5@gmail.com"

const KINDS = [
  { value: "bug", label: "Баг" },
  { value: "idea", label: "Идея" },
  { value: "question", label: "Вопрос" },
] as const

const KIND_ITEMS = KINDS.map((k) => ({ value: k.value, label: k.label }))

type Kind = (typeof KINDS)[number]["value"]
type Status = "idle" | "sending" | "ok" | "error"

const MIN_MESSAGE = 10
const MAX_MESSAGE = 2000

const kindLabel = (kind: Kind) =>
  KINDS.find((k) => k.value === kind)?.label ?? kind

/** mailto fallback: keeps the message when the form service is unreachable. */
function mailtoHref(kind: Kind, message: string, contact: string): string {
  const body = [
    message.trim(),
    "",
    contact.trim() ? `Контакт: ${contact.trim()}` : "",
  ]
    .join("\n")
    .trim()
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(
    `PROBE · ${kindLabel(kind)}`
  )}&body=${encodeURIComponent(body)}`
}

/** Feedback form: client validation, one POST to Web3Forms, explicit states. */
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
      setFieldError(`Опишите проблему: ${MIN_MESSAGE}–${MAX_MESSAGE} символов`)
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
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          subject: `PROBE · ${kindLabel(kind)}`,
          from_name: "PROBE",
          kind: kindLabel(kind),
          message: trimmed,
          contact: contact.trim() || "не указан",
          // Honeypot is a real field of the service: bots tick it, people do not.
          botcheck: website !== "",
        }),
      })
      const data = (await response.json().catch(() => null)) as {
        success?: boolean
      } | null
      if (response.ok && data?.success) {
        setStatus("ok")
        setMessage("")
        setContact("")
        return
      }
      setError("Сервис не принял сообщение. Попробуйте ещё раз через минуту.")
      setStatus("error")
    } catch {
      setError(
        "Нет связи с сервисом отправки. Проверьте сеть и попробуйте ещё раз."
      )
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
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            тип обращения
          </span>
          <Select
            items={KIND_ITEMS}
            value={kind}
            onValueChange={(value) => {
              if (value) setKind(value as Kind)
            }}
            disabled={sending}
          >
            <SelectTrigger
              className="h-8 w-full font-mono text-sm"
              aria-label="Тип обращения"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KINDS.map((k) => (
                <SelectItem
                  key={k.value}
                  value={k.value}
                  className="font-mono text-sm"
                >
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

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
          <div className="flex flex-col gap-1.5">
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
            <a
              href={mailtoHref(kind, message, contact)}
              className="w-fit font-mono text-[0.7rem] text-foreground underline underline-offset-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Отправить письмом на {FEEDBACK_EMAIL}
            </a>
          </div>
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
