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
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        На главную
      </Link>
      <h1 className="mb-4 text-lg font-medium">Инженерный комбайн</h1>
      <ToolHub />
    </main>
  )
}
