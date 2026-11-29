"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft, Download, Plus, Save, Trash2, Upload } from "lucide-react"

import { ToolPanel } from "@/components/tool-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  api,
  describeApiError,
  type MapDetail,
  type RegisterAccess,
  type RegisterRow,
  type RegisterType,
  type VersionDetail,
} from "@/lib/api"
import { useSession } from "@/hooks/use-session"
import { cn } from "@/lib/utils"

const TYPES: { value: RegisterType; label: string }[] = [
  { value: "u16", label: "u16" },
  { value: "s16", label: "s16" },
  { value: "u32", label: "u32" },
  { value: "s32", label: "s32" },
  { value: "f32", label: "f32" },
  { value: "bit", label: "bit" },
  { value: "string", label: "string" },
]

const ACCESS: { value: RegisterAccess; label: string }[] = [
  { value: "r", label: "r" },
  { value: "w", label: "w" },
  { value: "rw", label: "rw" },
]

const FUNCTIONS = [1, 2, 3, 4, 6, 16].map((value) => ({
  value: String(value),
  label: String(value),
}))

const STATUS_LABEL: Record<string, string> = {
  draft: "черновик",
  published: "опубликована",
  superseded: "заменена",
}

function signature(rows: RegisterRow[]): string {
  return JSON.stringify(
    rows.map((row) => [
      row.function,
      row.address,
      row.data_type,
      row.scale,
      row.unit,
      row.access,
      row.name,
      row.description,
      row.bit_offset,
      row.bit_length,
    ])
  )
}

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

function emptyRow(nextAddress: number): RegisterRow {
  return {    function: 3,
    address: nextAddress,
    data_type: "u16",
    scale: 1,
    unit: null,
    access: "r",
    name: `Регистр ${nextAddress}`,
    description: null,
    bit_offset: null,
    bit_length: null,
  }
}

export default function MapPage() {
  const params = useParams<{ mapId: string }>()
  const mapId = Array.isArray(params.mapId) ? params.mapId[0] : params.mapId
  const { session, ready } = useSession()
  const token = session?.access_token ?? null

  const [map, setMap] = useState<MapDetail | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [version, setVersion] = useState<VersionDetail | null>(null)
  const [rows, setRows] = useState<RegisterRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<"saving" | "publishing" | "versioning" | null>(
    null
  )
  const [mapReload, setMapReload] = useState(0)
  const [versionReload, setVersionReload] = useState(0)

  // Session comes from the shared hook, so /login and this page agree.

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api.maps
      .get(token, mapId, controller.signal)
      .then((detail) => {
        setMap(detail)
        setSelected((current) => {
          if (current && detail.versions.some((item) => item.version === current)) {
            return current
          }
          const draft = detail.versions.find((item) => item.status === "draft")
          return (
            draft?.version ??
            detail.published_version ??
            detail.versions[0]?.version ??
            null
          )
        })
        setLoading(false)
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        setError(describeApiError(cause))
        setLoading(false)
      })
    return () => controller.abort()
  }, [token, mapId, mapReload])

  useEffect(() => {
    if (!token || selected === null) return
    const controller = new AbortController()
    api.maps
      .version(token, mapId, selected, controller.signal)
      .then((detail) => {
        setVersion(detail)
        setRows(detail.registers)
        setError(null)
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        setError(describeApiError(cause))
      })
    return () => controller.abort()
  }, [token, mapId, selected, versionReload])

  const isDraft = version?.status === "draft"
  const dirty =
    version !== null && signature(rows) !== signature(version.registers)

  function updateRow(index: number, patch: Partial<RegisterRow>) {
    setRows((prev) =>
      prev.map((row, position) =>
        position === index ? { ...row, ...patch } : row
      )
    )
  }

  function changeType(index: number, type: RegisterType) {
    updateRow(
      index,
      type === "bit"
        ? { data_type: type, bit_offset: 0, bit_length: 1 }
        : { data_type: type, bit_offset: null, bit_length: null }
    )
  }

  function addRow() {
    const nextAddress = rows.reduce(
      (max, row) => Math.max(max, row.address + 1),
      0
    )
    setRows((prev) => [...prev, emptyRow(nextAddress)])
  }

  async function save() {
    if (!token || !version || busy) return
    setBusy("saving")
    setNotice(null)
    setError(null)
    try {
      const saved = await api.maps.saveRegisters(
        token,
        mapId,
        version.version,
        rows
      )
      setRows(saved.registers)
      setVersion((prev) =>
        prev ? { ...prev, registers: saved.registers } : prev
      )
      setNotice(
        `Сохранено: ${saved.registers.length} ${plural(
          saved.registers.length,
          "регистр",
          "регистра",
          "регистров"
        )}.`
      )
      setMapReload((value) => value + 1)
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setBusy(null)
    }
  }

  async function publish() {
    if (!token || !version || busy) return
    if (dirty) {
      setError("Сначала сохраните изменения.")
      return
    }
    setBusy("publishing")
    setNotice(null)
    setError(null)
    try {
      const result = await api.maps.publish(token, mapId, version.version)
      setNotice(
        `Опубликована версия ${result.version}` +
          (result.superseded_version
            ? `, версия ${result.superseded_version} стала заменённой.`
            : ".")
      )
      setMapReload((value) => value + 1)
      setVersionReload((value) => value + 1)
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setBusy(null)
    }
  }

  async function createVersion() {
    if (!token || busy) return
    setBusy("versioning")
    setNotice(null)
    setError(null)
    try {
      const created = await api.maps.createVersion(token, mapId)
      setNotice(`Создан черновик версии ${created.version}.`)
      setMapReload((value) => value + 1)
      setSelected(created.version)
    } catch (cause) {
      setError(describeApiError(cause))
    } finally {
      setBusy(null)
    }
  }

  async function exportHeader() {
    if (!token || selected === null) return
    try {
      const blob = await api.maps.exportHeader(token, mapId, selected)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `registers_v${selected}.h`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (cause) {
      setError(describeApiError(cause))
    }
  }

  if (!ready) {
    return (
      <main className="mx-auto w-full max-w-5xl p-6">
        <p className="font-mono text-xs text-muted-foreground">
          Проверяем сессию…
        </p>
      </main>
    )
  }

  if (!token) {
    return (
      <main className="mx-auto w-full max-w-5xl p-6">
        <p className="text-sm">Нужен вход.</p>
        <Link href="/login" className="font-mono text-xs underline">
          Войти
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-5xl p-6">
      <Link
        href="/library"
        className="mb-4 inline-flex items-center gap-1 rounded-sm font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        К библиотеке
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-lg font-medium tracking-tight">
            {map?.device ?? "Карта регистров"}
          </h1>
          <p className="mt-1 font-mono text-[0.65rem] text-muted-foreground">
            {[
              map?.vendor,
              map?.model,
              map ? `slave ${map.slave_id}` : null,
              map?.visibility,
            ]
              .filter(Boolean)
              .join(" · ") || "загрузка…"}
          </p>
        </div>
        {map?.published_version ? (
          <span className="rounded-full border border-success/40 bg-success/10 px-2 py-0.5 font-mono text-[0.6rem]">
            pub v{map.published_version}
          </span>
        ) : (
          <span className="rounded-full border px-2 py-0.5 font-mono text-[0.6rem] text-muted-foreground">
            нет публикации
          </span>
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-3 rounded-md border border-success/40 bg-success/10 px-2 py-1.5 font-mono text-xs">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-col gap-4">
        <ToolPanel index="01" title="Версии и публикация">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Версии">
            {(map?.versions ?? []).map((item) => (
              <button
                key={item.version}
                type="button"
                aria-pressed={selected === item.version}
                onClick={() => setSelected(item.version)}
                className={cn(
                  "rounded-md border px-2 py-1 font-mono text-[0.65rem] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  selected === item.version
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-muted"
                )}
              >
                v{item.version} · {STATUS_LABEL[item.status] ?? item.status}
                {item.register_count ? ` · ${item.register_count}` : ""}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={save}
              disabled={!isDraft || !dirty || busy !== null}
            >
              <Save />
              {busy === "saving" ? "Сохраняем…" : "Сохранить"}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={publish}
              disabled={!isDraft || dirty || rows.length === 0 || busy !== null}
            >
              <Upload />
              {busy === "publishing" ? "Публикуем…" : "Опубликовать"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={createVersion}
              disabled={busy !== null}
            >
              <Plus />
              Новая версия
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={exportHeader}
              disabled={selected === null}
            >
              <Download />
              Экспорт .h
            </Button>
          </div>

          {dirty ? (
            <p className="font-mono text-[0.6rem] text-muted-foreground">
              есть несохранённые изменения — публикация недоступна
            </p>
          ) : null}
          {!isDraft && version ? (
            <p className="font-mono text-[0.6rem] text-muted-foreground">
              версия {version.version} в статусе «
              {STATUS_LABEL[version.status] ?? version.status}» — только чтение
            </p>
          ) : null}
        </ToolPanel>

        <ToolPanel index="02" title="Регистры">
          {loading ? (
            <p className="font-mono text-xs text-muted-foreground">Загрузка…</p>
          ) : null}

          {!loading && rows.length === 0 ? (
            <p className="font-mono text-xs text-muted-foreground">
              В этой версии нет регистров. Добавьте первый.
            </p>
          ) : null}

          <ul className="flex flex-col gap-2">
            {rows.map((row, index) => (
              <li
                key={row.id ?? `new-${index}`}
                className="rounded-xl border bg-card p-3"
              >
                <div className="grid gap-2 sm:grid-cols-4">
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      имя
                    </span>
                    <Input
                      value={row.name}
                      disabled={!isDraft}
                      onChange={(event) =>
                        updateRow(index, { name: event.target.value })
                      }
                      className="h-7 font-mono text-xs"
                      aria-label={`Имя регистра ${index + 1}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      адрес
                    </span>
                    <Input
                      inputMode="numeric"
                      value={row.address}
                      disabled={!isDraft}
                      onChange={(event) =>
                        updateRow(index, {
                          address:
                            Number(event.target.value.replace(/\D/g, "")) || 0,
                        })
                      }
                      className="h-7 font-mono text-xs"
                      aria-label={`Адрес регистра ${index + 1}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      функция
                    </span>
                    <Select
                      items={FUNCTIONS}
                      value={String(row.function)}
                      onValueChange={(value) => {
                        if (value) updateRow(index, { function: Number(value) })
                      }}
                      disabled={!isDraft}
                    >
                      <SelectTrigger
                        className="h-7 w-full font-mono text-xs"
                        aria-label={`Функция регистра ${index + 1}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FUNCTIONS.map((entry) => (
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
                      тип
                    </span>
                    <Select
                      items={TYPES}
                      value={row.data_type}
                      onValueChange={(value) => {
                        if (value) changeType(index, value as RegisterType)
                      }}
                      disabled={!isDraft}
                    >
                      <SelectTrigger
                        className="h-7 w-full font-mono text-xs"
                        aria-label={`Тип регистра ${index + 1}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TYPES.map((entry) => (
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
                      масштаб
                    </span>
                    <Input
                      inputMode="decimal"
                      value={row.scale}
                      disabled={!isDraft}
                      onChange={(event) =>
                        updateRow(index, {
                          scale: Number(event.target.value) || 1,
                        })
                      }
                      className="h-7 font-mono text-xs"
                      aria-label={`Масштаб регистра ${index + 1}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      единица
                    </span>
                    <Input
                      value={row.unit ?? ""}
                      disabled={!isDraft}
                      onChange={(event) =>
                        updateRow(index, {
                          unit: event.target.value || null,
                        })
                      }
                      className="h-7 font-mono text-xs"
                      aria-label={`Единица регистра ${index + 1}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      доступ
                    </span>
                    <Select
                      items={ACCESS}
                      value={row.access}
                      onValueChange={(value) => {
                        if (value) {
                          updateRow(index, { access: value as RegisterAccess })
                        }
                      }}
                      disabled={!isDraft}
                    >
                      <SelectTrigger
                        className="h-7 w-full font-mono text-xs"
                        aria-label={`Доступ регистра ${index + 1}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACCESS.map((entry) => (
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

                  {row.data_type === "bit" ? (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[0.6rem] text-muted-foreground">
                          бит от
                        </span>
                        <Input
                          inputMode="numeric"
                          value={row.bit_offset ?? 0}
                          disabled={!isDraft}
                          onChange={(event) =>
                            updateRow(index, {
                              bit_offset:
                                Number(event.target.value.replace(/\D/g, "")) ||
                                0,
                            })
                          }
                          className="h-7 font-mono text-xs"
                          aria-label={`Бит от ${index + 1}`}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[0.6rem] text-muted-foreground">
                          бит длина
                        </span>
                        <Input
                          inputMode="numeric"
                          value={row.bit_length ?? 1}
                          disabled={!isDraft}
                          onChange={(event) =>
                            updateRow(index, {
                              bit_length:
                                Number(event.target.value.replace(/\D/g, "")) ||
                                1,
                            })
                          }
                          className="h-7 font-mono text-xs"
                          aria-label={`Бит длина ${index + 1}`}
                        />
                      </label>
                    </>
                  ) : null}

                  <div className="flex items-end justify-end sm:col-span-4">
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-xs"
                      disabled={!isDraft}
                      onClick={() =>
                        setRows((prev) =>
                          prev.filter((_, position) => position !== index)
                        )
                      }
                      aria-label={`Удалить регистр ${index + 1}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {isDraft ? (
            <div>
              <Button type="button" size="sm" variant="outline" onClick={addRow}>
                <Plus />
                Добавить регистр
              </Button>
            </div>
          ) : null}
        </ToolPanel>
      </div>
    </main>
  )
}
