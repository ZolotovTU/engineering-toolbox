import { NextResponse } from "next/server"

export const runtime = "nodejs"

const KINDS = new Set(["bug", "idea", "question"])
const KIND_LABELS: Record<string, string> = {
  bug: "Баг",
  idea: "Идея",
  question: "Вопрос",
}

const MAX_MESSAGE = 2000
const MIN_MESSAGE = 10
const MAX_CONTACT = 200

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 10 * 60 * 1000
const hits = new Map<string, number[]>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > RATE_LIMIT
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  return forwarded?.split(",")[0]?.trim() || "unknown"
}

type Delivery = { ok: true } | { ok: false; status: number; error: string }

async function deliver(text: string): Promise<Delivery> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  const apiBase = process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org"

  if (!token || !chatId) {
    return {
      ok: false,
      status: 503,
      error:
        "Отправка пока не настроена на сервере. Напишите на почту из футера.",
    }
  }

  try {
    const response = await fetch(`${apiBase}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        error: "Сервис доставки не принял сообщение. Попробуйте позже.",
      }
    }
    return { ok: true }
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Не удалось связаться с сервисом доставки. Проверьте сеть.",
    }
  }
}

/** Accepts a feedback message and forwards it to the owner via Telegram. */
export async function POST(request: Request) {
  const ip = clientIp(request)
  if (isRateLimited(ip)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Слишком много сообщений. Попробуйте через 10 минут.",
      },
      { status: 429 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: "Неверный формат запроса." },
      { status: 400 }
    )
  }

  const payload = (body ?? {}) as Record<string, unknown>
  const website = typeof payload.website === "string" ? payload.website : ""
  const kind = typeof payload.kind === "string" ? payload.kind : ""
  const message =
    typeof payload.message === "string" ? payload.message.trim() : ""
  const contact =
    typeof payload.contact === "string" ? payload.contact.trim() : ""

  // Honeypot: pretend success so bots do not learn the rule.
  if (website !== "") return NextResponse.json({ ok: true })

  if (!KINDS.has(kind)) {
    return NextResponse.json(
      { ok: false, error: "Выберите тип обращения." },
      { status: 400 }
    )
  }
  if (message.length < MIN_MESSAGE || message.length > MAX_MESSAGE) {
    return NextResponse.json(
      {
        ok: false,
        error: `Сообщение должно быть от ${MIN_MESSAGE} до ${MAX_MESSAGE} символов.`,
      },
      { status: 400 }
    )
  }
  if (contact.length > MAX_CONTACT) {
    return NextResponse.json(
      { ok: false, error: "Контакт длиннее 200 символов." },
      { status: 400 }
    )
  }

  const lines = [
    `Обратная связь: ${KIND_LABELS[kind] ?? kind}`,
    "",
    message,
    "",
    contact ? `Контакт: ${contact}` : "Контакт: не указан",
  ]

  const result = await deliver(lines.join("\n"))
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    )
  }
  return NextResponse.json({ ok: true })
}
