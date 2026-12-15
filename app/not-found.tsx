import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Страница не найдена",
}

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <p className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
        404
      </p>
      <h1 className="mt-2 font-mono text-lg font-medium tracking-tight">
        Страница не найдена
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Возможно, раздел переехал: библиотека заменена AI-проверкой схем.
      </p>
      <div className="mt-5 flex flex-wrap gap-3 font-mono text-xs">
        <Link
          href="/"
          className="rounded-md border px-3 py-1.5 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          На главную
        </Link>
        <Link
          href="/tools"
          className="rounded-md border px-3 py-1.5 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Инструменты
        </Link>
        <Link
          href="/schematic"
          className="rounded-md border px-3 py-1.5 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Проверка схем
        </Link>
      </div>
    </main>
  )
}
