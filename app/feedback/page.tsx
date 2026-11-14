import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { FeedbackForm } from "@/components/feedback-form"

export const metadata = {
  title: "Обратная связь",
}

export default function FeedbackPage() {
  return (
    <main className="max-w-3xl p-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 rounded-sm font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" />
        На главную
      </Link>
      <div className="mb-4">
        <h1 className="font-mono text-lg font-medium tracking-tight">
          Обратная связь
        </h1>
        <p className="mt-1 font-mono text-[0.65rem] text-muted-foreground">
          баг, идея или вопрос · ответ в течение рабочего дня
        </p>
      </div>
      <FeedbackForm />
    </main>
  )
}
