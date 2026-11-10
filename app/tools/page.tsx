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
        className="mb-4 inline-flex items-center gap-1 rounded-sm font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        На главную
      </Link>
      <h1 className="mb-1 font-mono text-lg font-medium tracking-tight">
        Инженерный комбайн
      </h1>
      <p className="mb-4 font-mono text-[0.65rem] text-muted-foreground">
        4 модуля · локальный расчёт
      </p>
      <ToolHub />
    </main>
  )
}
