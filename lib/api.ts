export type Profile = {
  id: string
  email: string
  display_name: string | null
  role: "user" | "editor" | "admin"
}

export type SchematicSeverity = "blocker" | "warning" | "info"
export type SchematicCategory =
  | "power"
  | "analog"
  | "digital"
  | "protection"
  | "labeling"
  | "other"
export type SchematicVerdict = "ok" | "needs_review" | "unreadable"

export type SchematicFinding = {
  severity: SchematicSeverity
  category: SchematicCategory
  title: string
  detail: string
  location: string | null
  suggestion: string | null
  confidence: number
}

export type SchematicAnswer = {
  summary: string
  verdict: SchematicVerdict
  findings: SchematicFinding[]
  questions: string[]
  unreadable: string[]
}

export type SchematicQuota = {
  limit: number
  used: number
  remaining: number
  tokens_limit: number
  tokens_used: number
  tokens_remaining: number
  reset_at: string
}

export type SchematicCheckInput = {
  image_base64: string
  media_type: "image/png" | "image/jpeg" | "image/webp"
  focus?: string
}

export type SchematicCheckResponse = {
  data: SchematicAnswer
  meta: {
    request_id: string
    model: string
    latency_ms: number
    usage: Record<string, unknown> | null
    quota: SchematicQuota
  }
}

export class ApiError extends Error {
  status: number
  code: string
  details: unknown

  constructor(status: number, code: string, details?: unknown) {
    super(code)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details
  }
}

const BASE_URL = resolveBaseUrl()

function resolveBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim()
  const isProduction = process.env.NODE_ENV === "production"

  // Local development talks to uvicorn directly; a production build must use
  // the same-origin Vercel function. A localhost URL in production can only be
  // a stale env var, so it is replaced instead of breaking the UI.
  if (!configured) {
    return isProduction ? "/api" : "http://127.0.0.1:8000"
  }
  if (
    isProduction &&
    /^https?:\/\/(127\.0\.0\.1|localhost)(?::|\/|$)/i.test(configured)
  ) {
    return "/api"
  }
  return configured.replace(/\/+$/, "")
}

type RequestOptions = {
  token: string
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${options.token}`,
    Accept: "application/json",
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json"
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? (payload as { detail?: { code?: string } }).detail
        : undefined
    throw new ApiError(
      response.status,
      detail?.code ?? "request_failed",
      detail
    )
  }

  return payload as T
}

export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Сессия истекла — войдите заново."
    if (error.status === 403) return "Недостаточно прав для этого действия."
    if (error.status === 404) return "Запись не найдена."
    if (error.status === 422) {
      if (error.code === "invalid_image")
        return "Не удалось прочитать изображение. Загрузите PNG, JPG или WebP."
      if (error.code === "unsupported_type")
        return "Формат не поддерживается: нужны PNG, JPG или WebP."
      if (error.code === "too_large")
        return "Изображение больше лимита: ≤4096 px по стороне, ≤12 Мп и ≤3 МБ."
      return "Проверьте значения полей."
    }
    if (error.status === 429) {
      if (error.code === "quota_exceeded")
        return "Лимит 3 проверки в день исчерпан — попробуйте завтра."
      if (error.code === "rate_limited")
        return "Слишком частый запрос — подождите 20 секунд."
      if (error.code === "budget_exceeded")
        return "Дневной бюджет токенов исчерпан — попробуйте завтра."
      return "Лимит запросов исчерпан — попробуйте позже."
    }
    if (error.status === 503) {
      switch (error.code) {
        case "ai_unavailable":
          return "AI-провайдер недоступен. Повторите попытку позже."
        case "ai_invalid_output":
          return "Ответ модели не прошёл проверку — повторите попытку."
        case "auth_unavailable":
          return "Сервис входа недоступен. Повторите позже."
        case "store_unavailable":
          return "База данных недоступна. Повторите позже."
        default:
          return `Сервис временно недоступен (${error.code}).`
      }
    }
    return `Ошибка API: ${error.code}`
  }
  if (error instanceof TypeError) {
    return process.env.NODE_ENV === "production"
      ? "Сервис API недоступен. Повторите запрос позже."
      : "Сеть недоступна. Проверьте, что backend запущен на 127.0.0.1:8000."
  }
  if (error instanceof Error) return error.message
  return "Не удалось выполнить запрос."
}

export const api = {
  me(token: string, signal?: AbortSignal): Promise<Profile> {
    return request<Profile>("/me", { token, signal })
  },

  schematicQuota(
    token: string,
    signal?: AbortSignal
  ): Promise<{ quota: SchematicQuota }> {
    return request<{ quota: SchematicQuota }>("/schematic/quota", {
      token,
      signal,
    })
  },

  schematicCheck(
    token: string,
    body: SchematicCheckInput,
    signal?: AbortSignal
  ): Promise<SchematicCheckResponse> {
    return request<SchematicCheckResponse>("/schematic-check", {
      token,
      method: "POST",
      body,
      signal,
    })
  },
}
