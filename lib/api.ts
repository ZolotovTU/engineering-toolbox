export type CatalogKind = "nominal" | "package" | "wire" | "material" | "note"

export type CatalogItem = {
  id: string
  kind: CatalogKind
  code: string
  title: string
  summary: string
  data: Record<string, unknown>
  tags: string[]
  source_url: string | null
  version: number
  published: boolean
}

export type Page<T> = {
  items: T[]
  total: number
}

export type MapVersion = {
  version: number
  status: "draft" | "published" | "superseded"
  created_at: string
  published_at: string | null
  register_count: number
}

export type RegisterMap = {
  id: string
  owner_id: string
  device: string
  vendor: string | null
  model: string | null
  slave_id: number
  description: string | null
  visibility: "private" | "team" | "public"
  published_version: number | null
  created_at: string
  updated_at: string
  versions?: MapVersion[]
}

export type MapCreate = {
  device: string
  vendor?: string | null
  model?: string | null
  slave_id: number
  description?: string | null
  visibility: "private" | "team" | "public"
}

export type Profile = {
  id: string
  email: string
  display_name: string | null
  role: "user" | "editor" | "admin"
}

export type RegisterType =
  | "u16"
  | "s16"
  | "u32"
  | "s32"
  | "f32"
  | "bit"
  | "string"

export type RegisterAccess = "r" | "w" | "rw"

export type RegisterRow = {
  id?: string
  function: number
  address: number
  data_type: RegisterType
  scale: number
  unit: string | null
  access: RegisterAccess
  name: string
  description: string | null
  bit_offset: number | null
  bit_length: number | null
}

export type MapDetail = RegisterMap & { versions: MapVersion[] }

export type VersionDetail = {
  id: string
  version: number
  status: "draft" | "published" | "superseded"
  notes: string | null
  created_at: string
  published_at: string | null
  registers: RegisterRow[]
}

export type PublishResult = {
  status: "published"
  version: number
  superseded_version: number | null
}

export type CatalogItemInput = {
  kind: CatalogKind
  code: string
  title: string
  summary: string
  data?: Record<string, unknown>
  tags?: string[]
  source_url?: string | null
  published?: boolean
}

export type AssistCitation = {
  chunk_id: string
  library_id: string
  topic: string
  source_url: string
}

export type AssistAnswer = {
  answer: string
  citations: AssistCitation[]
  needs_clarification: boolean
  insufficient_context: boolean
}

export type AssistResponse = {
  data: AssistAnswer
  meta: {
    request_id: string
    model: string
    origin: "snapshot" | "live"
    latency_ms: number
    usage: Record<string, unknown> | null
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

function catalogParams(kind?: CatalogKind, query?: string): string {
  const params = new URLSearchParams()
  if (kind) params.set("kind", kind)
  if (query?.trim()) params.set("query", query.trim())
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Сессия истекла — войдите заново."
    if (error.status === 403) return "Недостаточно прав для этого действия."
    if (error.status === 404) return "Запись не найдена."
    if (error.status === 422) return "Проверьте значения полей."
    if (error.status === 429)
      return "Лимит 20 вопросов в час исчерпан — попробуйте позже."
    if (error.status === 503) {
      switch (error.code) {
        case "ai_unavailable":
          return "AI-провайдер недоступен. Проверьте POLZA_API_KEY и LLM_MODEL на сервере."
        case "ai_invalid_output":
          return "Ответ модели не прошёл проверку — повторите вопрос."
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
  return "Не удалось выполнить запрос."
}

export const api = {
  me(token: string, signal?: AbortSignal): Promise<Profile> {
    return request<Profile>("/me", { token, signal })
  },

  catalog: {
    list(
      token: string,
      options: { kind?: CatalogKind; query?: string; signal?: AbortSignal } = {}
    ): Promise<Page<CatalogItem>> {
      const qs = catalogParams(options.kind, options.query)
      return request<Page<CatalogItem>>(`/catalog${qs}`, {
        token,
        signal: options.signal,
      })
    },
    create(token: string, body: CatalogItemInput): Promise<CatalogItem> {
      return request<CatalogItem>("/catalog", {
        token,
        method: "POST",
        body,
      })
    },
    patch(
      token: string,
      itemId: string,
      body: Omit<CatalogItemInput, "kind" | "code">
    ): Promise<CatalogItem> {
      return request<CatalogItem>(`/catalog/${itemId}`, {
        token,
        method: "PATCH",
        body,
      })
    },
    remove(token: string, itemId: string): Promise<void> {
      return request<void>(`/catalog/${itemId}`, {
        token,
        method: "DELETE",
      })
    },
  },

  assist(
    token: string,
    question: string,
    signal?: AbortSignal
  ): Promise<AssistResponse> {
    return request<AssistResponse>("/assist", {
      token,
      method: "POST",
      body: { question },
      signal,
    })
  },

  maps: {
    list(token: string, signal?: AbortSignal): Promise<Page<RegisterMap>> {
      return request<Page<RegisterMap>>("/register-maps?limit=50", {
        token,
        signal,
      })
    },
    create(token: string, body: MapCreate): Promise<RegisterMap> {
      return request<RegisterMap>("/register-maps", {
        token,
        method: "POST",
        body,
      })
    },
    get(token: string, mapId: string, signal?: AbortSignal): Promise<MapDetail> {
      return request<MapDetail>(`/register-maps/${mapId}`, { token, signal })
    },
    createVersion(token: string, mapId: string): Promise<{
      version: number
      status: string
      based_on: number | null
    }> {
      return request<{
        version: number
        status: string
        based_on: number | null
      }>(`/register-maps/${mapId}/versions`, {
        token,
        method: "POST",
      })
    },
    version(
      token: string,
      mapId: string,
      version: number,
      signal?: AbortSignal
    ): Promise<VersionDetail> {
      return request<VersionDetail>(
        `/register-maps/${mapId}/versions/${version}`,
        { token, signal }
      )
    },
    saveRegisters(
      token: string,
      mapId: string,
      version: number,
      registers: RegisterRow[]
    ): Promise<{
      version: number
      status: string
      registers: RegisterRow[]
    }> {
      // The API rejects unknown fields: an edit of an existing row carries
      // `id` from the server, but PUT expects only register fields.
      const payload = registers.map((row) => ({
        function: row.function,
        address: row.address,
        data_type: row.data_type,
        scale: row.scale,
        unit: row.unit,
        access: row.access,
        name: row.name,
        description: row.description,
        bit_offset: row.bit_offset,
        bit_length: row.bit_length,
      }))
      return request<{
        version: number
        status: string
        registers: RegisterRow[]
      }>(`/register-maps/${mapId}/versions/${version}/registers`, {
        token,
        method: "PUT",
        body: { registers: payload },
      })
    },
    publish(
      token: string,
      mapId: string,
      version: number
    ): Promise<PublishResult> {
      return request<PublishResult>(
        `/register-maps/${mapId}/versions/${version}/publish`,
        { token, method: "POST" }
      )
    },
    async exportHeader(
      token: string,
      mapId: string,
      version: number
    ): Promise<Blob> {
      const response = await fetch(
        `${BASE_URL}/register-maps/${mapId}/versions/${version}/export/c-header`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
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
      return response.blob()
    },
  },
}
