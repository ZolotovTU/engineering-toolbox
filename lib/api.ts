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

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"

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
    if (error.status === 503)
      return "Сервис временно недоступен, повторите позже."
    return `Ошибка API: ${error.code}`
  }
  if (error instanceof TypeError) {
    return "Сеть недоступна. Проверьте, что backend запущен на 127.0.0.1:8000."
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
  },
}
