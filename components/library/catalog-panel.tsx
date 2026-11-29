"use client"

import { useEffect, useState } from "react"
import { ExternalLink, Plus } from "lucide-react"

import { CatalogEditor } from "@/components/library/catalog-editor"
import { ToolPanel } from "@/components/tool-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  api,
  describeApiError,
  type CatalogItem,
  type CatalogKind,
} from "@/lib/api"
import { cn } from "@/lib/utils"

const KINDS: { value: CatalogKind | "all"; label: string }[] = [
  { value: "all", label: "все" },
  { value: "nominal", label: "номиналы" },
  { value: "package", label: "корпуса" },
  { value: "wire", label: "провода" },
  { value: "material", label: "материалы" },
  { value: "note", label: "заметки" },
]

const KIND_LABEL: Record<CatalogKind, string> = {
  nominal: "номинал",
  package: "корпус",
  wire: "провод",
  material: "материал",
  note: "заметка",
}

export function CatalogPanel({
  token,
  role,
}: {
  token: string
  role: "user" | "editor" | "admin"
}) {
  const canEdit = role === "editor" || role === "admin"
  const [kind, setKind] = useState<CatalogKind | "all">("all")
  const [query, setQuery] = useState("")
  const [items, setItems] = useState<CatalogItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorItem, setEditorItem] = useState<CatalogItem | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setLoading(true)
      setError(null)
      api.catalog
        .list(token, {
          kind: kind === "all" ? undefined : kind,
          query,
          signal: controller.signal,
        })
        .then((page) => {
          setItems(page.items)
          setTotal(page.total)
          setLoading(false)
        })
        .catch((cause) => {
          if (controller.signal.aborted) return
          setError(describeApiError(cause))
          setLoading(false)
        })
    }, 250)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [token, kind, query, reloadKey])

  function openCreate() {
    setEditorItem(null)
    setEditorOpen(true)
  }

  function openEdit(item: CatalogItem) {
    setEditorItem(item)
    setEditorOpen(true)
  }

  function closeEditor() {
    setEditorOpen(false)
    setEditorItem(null)
  }

  function saved() {
    closeEditor()
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  return (
    <ToolPanel index="01" title="Справочник электронщика">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Вид записи">
          {KINDS.map((entry) => (
            <button
              key={entry.value}
              type="button"
              aria-pressed={kind === entry.value}
              onClick={() => setKind(entry.value)}
              className={cn(
                "rounded-md border px-2 py-1 font-mono text-[0.65rem] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                kind === entry.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:bg-muted"
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>
        {canEdit ? (
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus />
            Новая запись
          </Button>
        ) : null}
      </div>

      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Поиск по коду или названию"
        aria-label="Поиск по справочнику"
        className="h-8 font-mono text-sm"
      />

      {editorOpen ? (
        <CatalogEditor
          token={token}
          item={editorItem}
          canDelete={role === "admin"}
          onSaved={saved}
          onCancel={closeEditor}
        />
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="font-mono text-xs text-muted-foreground">Загрузка…</p>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <p className="font-mono text-xs text-muted-foreground">
          Ничего не найдено. Измените вид или запрос.
        </p>
      ) : null}

      {!loading && !error && items.length > 0 ? (
        <p className="font-mono text-[0.6rem] text-muted-foreground">
          найдено: {total}
        </p>
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-1.5 rounded-xl border bg-card p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-sm border px-1.5 py-0.5 font-mono text-[0.6rem] tracking-wide">
                {item.code}
              </span>
              <div className="flex items-center gap-1.5">
                {!item.published ? (
                  <span className="rounded-full border border-destructive/40 px-1.5 py-0.5 font-mono text-[0.5rem] text-destructive">
                    draft
                  </span>
                ) : null}
                <span className="font-mono text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">
                  {KIND_LABEL[item.kind]}
                </span>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="rounded-sm font-mono text-[0.55rem] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    править
                  </button>
                ) : null}
              </div>
            </div>
            <p className="text-sm font-medium">{item.title}</p>
            <p className="text-xs text-muted-foreground">{item.summary}</p>
            {item.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border px-1.5 py-0.5 font-mono text-[0.55rem] text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
            {item.source_url ? (
              <a
                href={item.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-auto inline-flex items-center gap-1 font-mono text-[0.6rem] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                источник
                <ExternalLink className="size-3" />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </ToolPanel>
  )
}
