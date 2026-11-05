import Link from "next/link"
import { ArrowRight } from "lucide-react"

export function LandingFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>Инженерный комбайн — локальный инструмент для повседневных задач.</p>
        <Link
          href="/tools"
          className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
        >
          Перейти к инструментам
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </footer>
  )
}
