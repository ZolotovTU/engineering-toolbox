"use client"

import { useEffect, useRef, useState } from "react"
import { FileImage, RotateCcw, Sparkles, Upload } from "lucide-react"

import { ToolPanel } from "@/components/tool-panel"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  api,
  describeApiError,
  type SchematicAnswer,
  type SchematicQuota,
} from "@/lib/api"
import {
  prepareSchematicImage,
  validateSchematicFile,
  type PreparedSchematicImage,
} from "@/lib/schematic-image"

type Phase = "idle" | "preparing" | "analyzing"

const VERDICT_LABEL: Record<SchematicAnswer["verdict"], string> = {
  ok: "Явных замечаний нет",
  needs_review: "Нужно проверить",
  unreadable: "Схема нечитаема",
}

const SEVERITY_LABEL = {
  blocker: "блокер",
  warning: "предупреждение",
  info: "информация",
} as const

const CATEGORY_LABEL = {
  power: "питание",
  analog: "аналог",
  digital: "цифра",
  protection: "защита",
  labeling: "подписи",
  other: "прочее",
} as const

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 font-mono text-xs text-foreground"
    >
      {children}
    </div>
  )
}

export function SchematicCheck({ token }: { token: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [prepared, setPrepared] = useState<PreparedSchematicImage | null>(null)
  const [focus, setFocus] = useState("")
  const [phase, setPhase] = useState<Phase>("idle")
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState<SchematicAnswer | null>(null)
  const [meta, setMeta] = useState<string | null>(null)
  const [quota, setQuota] = useState<SchematicQuota | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .schematicQuota(token, controller.signal)
      .then((response) => setQuota(response.quota))
      .catch(() => null)
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    return () => {
      if (prepared?.previewUrl) URL.revokeObjectURL(prepared.previewUrl)
    }
  }, [prepared?.previewUrl])

  const busy = phase !== "idle"
  const quotaExhausted = quota !== null && quota.remaining <= 0

  async function handleFile(file: File | undefined) {
    if (!file || busy) return
    const validation = validateSchematicFile(file)
    if (validation) {
      setError(validation)
      return
    }
    setError(null)
    setAnswer(null)
    setMeta(null)
    setPhase("preparing")
    try {
      const next = await prepareSchematicImage(file)
      setPrepared(next)
      setFileName(file.name)
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setPhase("idle")
    }
  }

  function resetResult() {
    if (busy) return
    if (prepared) URL.revokeObjectURL(prepared.previewUrl)
    setPrepared(null)
    setFileName(null)
    setAnswer(null)
    setMeta(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!prepared) {
      setError("Сначала загрузите изображение схемы.")
      return
    }
    if (quotaExhausted) {
      setError("Лимит 3 проверки в день исчерпан — попробуйте завтра.")
      return
    }
    setPhase("analyzing")
    setError(null)
    setAnswer(null)
    setMeta(null)
    try {
      const response = await api.schematicCheck(token, {
        image_base64: prepared.imageBase64,
        media_type: prepared.mediaType,
        ...(focus.trim() ? { focus: focus.trim() } : {}),
      })
      setAnswer(response.data)
      setQuota(response.meta.quota)
      setMeta(
        `${response.meta.model} · ${response.meta.latency_ms} мс · токены: ${
          response.meta.quota.tokens_used
        }/${response.meta.quota.tokens_limit}`
      )
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setPhase("idle")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ToolPanel index="01" title="Загрузка схемы">
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <div
            tabIndex={0}
            onPaste={(event) => {
              const file = event.clipboardData.files[0]
              if (file) void handleFile(file)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              void handleFile(event.dataTransfer.files[0])
            }}
            className="rounded-lg border border-dashed p-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <label
              htmlFor="schematic-file"
              className="flex cursor-pointer flex-col items-center gap-2 text-center"
            >
              <Upload className="size-5 text-muted-foreground" />
              <span className="font-mono text-xs">
                Перетащите PNG, JPG или WebP сюда, вставьте из буфера (Ctrl+V)
                или выберите файл
              </span>
              <span className="font-sans text-[0.7rem] text-muted-foreground">
                Одна схема на проверку · ≤3 МБ · ≤4096 px · ≤12 Мп
              </span>
              <input
                ref={inputRef}
                id="schematic-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
            </label>
          </div>

          {prepared ? (
            <div className="flex flex-col gap-2 rounded-lg border bg-background/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.65rem] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <FileImage className="size-3.5" />
                  {fileName ?? "Схема"}
                </span>
                <span>
                  {prepared.width}×{prepared.height} px ·{" "}
                  {formatBytes(prepared.bytes)} · {prepared.mediaType}
                </span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={prepared.previewUrl}
                alt="Предпросмотр загруженной схемы"
                className="max-h-80 w-full rounded-md border object-contain"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <label
              htmlFor="schematic-focus"
              className="font-mono text-[0.65rem] text-muted-foreground"
            >
              Что проверить? (необязательно)
            </label>
            <Textarea
              id="schematic-focus"
              value={focus}
              onChange={(event) => setFocus(event.target.value.slice(0, 500))}
              maxLength={500}
              placeholder="например: питание и decoupling, обвязка ОУ, защита входов"
              className="min-h-16 font-mono text-xs"
              disabled={busy}
            />
          </div>

          {error ? <Alert>{error}</Alert> : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={busy || !prepared}>
              <Sparkles />
              {phase === "preparing"
                ? "Готовим изображение…"
                : phase === "analyzing"
                  ? "Анализируем…"
                  : "Проверить схему"}
            </Button>
            {prepared ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetResult}
                disabled={busy}
              >
                <RotateCcw />
                Сбросить
              </Button>
            ) : null}
            {quota ? (
              <span
                role="status"
                aria-label="Остаток квоты"
                className="font-mono text-[0.6rem] text-muted-foreground"
              >
                Осталось сегодня: {quota.remaining} из {quota.limit} · токены{" "}
                {quota.tokens_used}/{quota.tokens_limit}
              </span>
            ) : null}
          </div>
        </form>
      </ToolPanel>

      {answer ? (
        <ToolPanel index="02" title="Отчёт">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={
                "rounded-md border px-2 py-0.5 font-mono text-[0.65rem] " +
                (answer.verdict === "ok"
                  ? "border-success/50 text-foreground"
                  : answer.verdict === "unreadable"
                    ? "border-destructive/50 text-foreground"
                    : "border-border text-foreground")
              }
            >
              {VERDICT_LABEL[answer.verdict]}
            </span>
            {meta ? (
              <span className="font-mono text-[0.55rem] text-muted-foreground">
                {meta}
              </span>
            ) : null}
          </div>

          <p className="text-sm">{answer.summary}</p>

          {answer.findings.length > 0 ? (
            <ul
              aria-label="Замечания"
              className="flex flex-col gap-2"
            >
              {answer.findings.map((finding, index) => (
                <li
                  key={`${finding.title}-${index}`}
                  className={
                    "flex flex-col gap-1.5 rounded-lg border bg-background/40 p-3 " +
                    (finding.severity === "blocker"
                      ? "border-destructive/50"
                      : "")
                  }
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-foreground">
                      {finding.title}
                    </span>
                    <span className="font-mono text-[0.55rem] text-muted-foreground">
                      {SEVERITY_LABEL[finding.severity]} ·{" "}
                      {CATEGORY_LABEL[finding.category]} ·{" "}
                      {Math.round(finding.confidence * 100)}%
                    </span>
                  </div>
                  <p className="font-sans text-[0.8rem]">{finding.detail}</p>
                  {finding.location ? (
                    <p className="font-mono text-[0.6rem] text-muted-foreground">
                      Где: {finding.location}
                    </p>
                  ) : null}
                  {finding.suggestion ? (
                    <p className="font-sans text-[0.75rem] text-muted-foreground">
                      Рекомендация: {finding.suggestion}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-mono text-[0.65rem] text-muted-foreground">
              Явных ошибок не найдено — проверьте схему симуляцией и ERC.
            </p>
          )}

          {answer.unreadable.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">
                не удалось прочитать
              </span>
              <ul className="list-inside list-disc font-sans text-[0.75rem] text-muted-foreground">
                {answer.unreadable.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {answer.questions.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">
                уточните
              </span>
              <ul className="list-inside list-disc font-sans text-[0.75rem] text-muted-foreground">
                {answer.questions.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </ToolPanel>
      ) : null}

      <p className="font-sans text-[0.7rem] text-muted-foreground">
        AI-проверка предварительная и не заменяет ERC, симуляцию или проверку по
        datasheet. Изображение передаётся AI-провайдеру для анализа и не
        сохраняется в PROBE; в журнале остаются только метаданные.
      </p>
    </div>
  )
}
