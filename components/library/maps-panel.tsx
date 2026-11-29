"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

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
  type RegisterMap,
} from "@/lib/api"

type Visibility = "private" | "team" | "public"

const VISIBILITY: { value: Visibility; label: string }[] = [
  { value: "private", label: "private" },
  { value: "team", label: "team" },
  { value: "public", label: "public" },
]

const DATE_FORMAT = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "short",
})

const EMPTY_FORM = {
  device: "",
  vendor: "",
  model: "",
  slave_id: "1",
  visibility: "private" as Visibility,
}

export function MapsPanel({ token }: { token: string }) {
  const [maps, setMaps] = useState<RegisterMap[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [form, setForm] = useState(EMPTY_FORM)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [created, setCreated] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    api.maps
      .list(token, controller.signal)
      .then((page) => {
        setMaps(page.items)
        setError(null)
        setLoading(false)
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        setError(describeApiError(cause))
        setLoading(false)
      })
    return () => controller.abort()
  }, [token, reloadKey])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return

    const slaveId = Number(form.slave_id)
    if (!form.device.trim()) {
      setFormError("Укажите устройство.")
      return
    }
    if (!Number.isInteger(slaveId) || slaveId < 1 || slaveId > 247) {
      setFormError("Slave ID должен быть целым числом от 1 до 247.")
      return
    }

    setCreating(true)
    setFormError(null)
    setCreated(null)
    try {
      const map = await api.maps.create(token, {
        device: form.device.trim(),
        vendor: form.vendor.trim() || null,
        model: form.model.trim() || null,
        slave_id: slaveId,
        visibility: form.visibility,
      })
      setCreated(map.device)
      setForm(EMPTY_FORM)
      setOpen(false)
      setLoading(true)
      setError(null)
      setReloadKey((key) => key + 1)
    } catch (cause) {
      setFormError(describeApiError(cause))
    } finally {
      setCreating(false)
    }
  }

  return (
    <ToolPanel index="02" title="Карты регистров Modbus">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[0.6rem] text-muted-foreground">
          свои карты и публичные с опубликованной версией
        </p>
        <Button
          type="button"
          size="sm"
          variant={open ? "outline" : "default"}
          onClick={() => {
            setOpen((value) => !value)
            setFormError(null)
          }}
        >
          <Plus />
          {open ? "Свернуть" : "Новая карта"}
        </Button>
      </div>

      {created ? (
        <p className="rounded-md border border-success/40 bg-success/10 px-2 py-1.5 font-mono text-xs">
          Карта «{created}» создана: черновик версии 1.
        </p>
      ) : null}

      {open ? (
        <form
          className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2"
          onSubmit={submit}
          noValidate
        >
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              устройство *
            </span>
            <Input
              value={form.device}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, device: event.target.value }))
              }
              placeholder="ACME CL-100"
              className="h-8 font-mono text-sm"
              aria-label="Устройство"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              производитель
            </span>
            <Input
              value={form.vendor}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, vendor: event.target.value }))
              }
              className="h-8 font-mono text-sm"
              aria-label="Производитель"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              модель
            </span>
            <Input
              value={form.model}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, model: event.target.value }))
              }
              className="h-8 font-mono text-sm"
              aria-label="Модель"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              slave id
            </span>
            <Input
              inputMode="numeric"
              value={form.slave_id}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  slave_id: event.target.value.replace(/\D/g, "").slice(0, 3),
                }))
              }
              className="h-8 font-mono text-sm"
              aria-label="Slave ID"
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              видимость
            </span>
            <Select
              items={VISIBILITY}
              value={form.visibility}
              onValueChange={(value) => {
                if (value) {
                  setForm((prev) => ({
                    ...prev,
                    visibility: value as Visibility,
                  }))
                }
              }}
            >
              <SelectTrigger
                className="h-8 w-full font-mono text-sm"
                aria-label="Видимость"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISIBILITY.map((entry) => (
                  <SelectItem
                    key={entry.value}
                    value={entry.value}
                    className="font-mono text-sm"
                  >
                    {entry.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 font-mono text-xs text-destructive sm:col-span-2"
            >
              {formError}
            </p>
          ) : null}

          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={creating}>
              {creating ? "Создаём…" : "Создать карту"}
            </Button>
          </div>
        </form>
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

      {!loading && !error && maps.length === 0 ? (
        <p className="font-mono text-xs text-muted-foreground">
          Карт пока нет. Создайте первую — версия 1 будет черновиком.
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {maps.map((map) => (
          <li key={map.id}>
            <Link
              href={`/library/${map.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{map.device}</p>
                <p className="font-mono text-[0.6rem] text-muted-foreground">
                  {[map.vendor, map.model].filter(Boolean).join(" · ") ||
                    "без производителя"}{" "}
                  · slave {map.slave_id}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full border px-2 py-0.5 font-mono text-[0.55rem] text-muted-foreground">
                  {map.visibility}
                </span>
                {map.published_version ? (
                  <span className="rounded-full border border-success/40 bg-success/10 px-2 py-0.5 font-mono text-[0.55rem]">
                    pub v{map.published_version}
                  </span>
                ) : (
                  <span className="rounded-full border px-2 py-0.5 font-mono text-[0.55rem] text-muted-foreground">
                    draft
                  </span>
                )}
                <span className="font-mono text-[0.55rem] text-muted-foreground">
                  {DATE_FORMAT.format(new Date(map.updated_at))}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </ToolPanel>
  )
}
