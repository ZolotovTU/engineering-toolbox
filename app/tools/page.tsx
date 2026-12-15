import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { ToolHub } from "@/components/tool-hub"

export const metadata = {
  title: "Инструменты",
}

export default function ToolsPage() {
  return (
    <main className="max-w-3xl p-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 rounded-sm py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        На главную
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-mono text-lg font-medium tracking-tight">
            PROBE
          </h1>
          <p className="mt-1 font-mono text-[0.65rem] text-muted-foreground">
            5 модулей · локальный расчёт
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href="/schematic"
            className="inline-flex items-center rounded-sm py-1 font-mono text-[0.65rem] text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Проверка схем
          </Link>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.6rem] tracking-[0.16em] text-muted-foreground uppercase">
            <span className="size-1.5 rounded-full bg-success" />
            local · no server
          </span>
        </div>
      </div>
      <ToolHub />
    </main>
  )
}
