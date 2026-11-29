"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"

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
import {
  api,
  describeApiError,
  type CatalogItem,
  type CatalogKind,
} from "@/lib/api"

const KIND_OPTIONS: { value: CatalogKind; label: string }[] = [
  { value: "nominal", label: "номинал" },
  { value: "package", label: "корпус" },
  { value: "wire", label: "провод" },
  { value: "material", label: "материал" },
  { value: "note", label: "заметка" },
]

type Props = {
  token: string
  item: CatalogItem | null
  canDelete: boolean
  onSaved: () => void
  onCancel: () => void
}

export function CatalogEditor({
  token,
  item,
  canDelete,
  onSaved,
  onCancel,
}: Props) {
  const [kind, setKind] = useState<CatalogKind>(item?.kind ?? "note")
  const [code, setCode] = useState(item?.code ?? "")
  const [title, setTitle] = useState(item?.title ?? "")
  const [summary, setSummary] = useState(item?.summary ?? "")
  const [tags, setTags] = useState((item?.tags ?? []).join(", "))
  const [sourceUrl, setSourceUrl] = useState(item?.source_url ?? "")
  const [dataJson, setDataJson] = useState(
    JSON.stringify(item?.data ?? {}, null, 2)
  )
  const [published, setPublished] = useState(item?.published ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!code.trim() || !title.trim() || !summary.trim()) {
      setError("Код, название и краткое описание обязательны.")
      return
    }
    let data: Record<string, unknown>
    try {
      const parsed = JSON.parse(dataJson || "{}")
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("not an object")
      }
      data = parsed as Record<string, unknown>
    } catch {
      setError("Параметры должны быть JSON-объектом.")
      return
    }

    setSaving(true)
    setError(null)
    try {
      const payload = {
        title: title.trim(),
        summary: summary.trim(),
        data,
        tags: tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        source_url: sourceUrl.trim() || null,
        published,
      }
      if (item) {
        await api.catalog.patch(token, item.id, payload)
      } else {
        await api.catalog.create(token, { ...payload, kind, code: code.trim() })
      }
      onSaved()
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!item || saving) return
    if (!window.confirm(`Удалить запись «${item.title}»?`)) return
    setSaving(true)
    setError(null)
    try {
      await api.catalog.remove(token, item.id)
      onSaved()
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-xl border bg-card p-3"
      onSubmit={save}
      noValidate
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[0.65rem] tracking-[0.12em] text-muted-foreground uppercase">
          {item ? "правка записи" : "новая запись"}
        </span>
        <span className="font-mono text-[0.55rem] text-muted-foreground">
          {item ? `v${item.version}` : "draft"}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            вид
          </span>
          <Select
            items={KIND_OPTIONS}
            value={kind}
            onValueChange={(value) => {
              if (value) setKind(value as CatalogKind)
            }}
            disabled={Boolean(item)}
          >
            <SelectTrigger
              className="h-8 w-full font-mono text-xs"
              aria-label="Вид записи"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KIND_OPTIONS.map((entry) => (
                <SelectItem
                  key={entry.value}
                  value={entry.value}
                  className="font-mono text-xs"
                >
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            код
          </span>
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            disabled={Boolean(item)}
            className="h-8 font-mono text-xs"
            aria-label="Код"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            теги
          </span>
          <Input
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="smd, passive"
            className="h-8 font-mono text-xs"
            aria-label="Теги"
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            название
          </span>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-8 font-mono text-xs"
            aria-label="Название"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            источник
          </span>
          <Input
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://…"
            className="h-8 font-mono text-xs"
            aria-label="Источник"
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-3">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            кратко
          </span>
          <Textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            className="min-h-16 font-mono text-xs"
            aria-label="Кратко"
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-3">
          <span className="font-mono text-[0.6rem] text-muted-foreground">
            параметры (JSON)
          </span>
          <Textarea
            value={dataJson}
            onChange={(event) => setDataJson(event.target.value)}
            className="min-h-24 font-mono text-xs"
            aria-label="Параметры JSON"
          />
        </label>
      </div>

      <label className="flex items-center gap-2 font-mono text-xs">
        <input
          type="checkbox"
          checked={published}
          onChange={(event) => setPublished(event.target.checked)}
          className="size-3.5 accent-[var(--success)]"
        />
        опубликовано
      </label>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Сохраняем…" : "Сохранить"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          Отмена
        </Button>
        {item && canDelete ? (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={remove}
            disabled={saving}
          >
            <Trash2 />
            Удалить
          </Button>
        ) : null}
      </div>
    </form>
  )
}
