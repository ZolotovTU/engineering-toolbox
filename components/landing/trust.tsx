import { Database, Sparkles, WifiOff } from "lucide-react"

import { Reveal } from "@/components/landing/reveal"

const FACTS = [
  {
    icon: WifiOff,
    label: "инструменты — в браузере",
    text: "CRC, кадры Modbus, protobuf и расчёты считаются локально. Hex-дамп не уходит на сервер, аккаунт не нужен.",
  },
  {
    icon: Database,
    label: "проверка схем — по входу",
    text: "Загрузите PNG, JPG или WebP после входа: AI вернёт замечания с уверенностью. Изображение не сохраняется, в журнале — только метаданные.",
  },
  {
    icon: Sparkles,
    label: "AI — с проверкой ответа",
    text: "Отчёт проходит строгую JSON-схему, а запрос ограничен квотой и бюджетом токенов. Ключ провайдера остаётся на сервере.",
  },
]

export function LandingTrust() {
  return (
    <section className="border-t">
      <Reveal className="mx-auto w-full max-w-5xl px-6 py-20">
        <div className="max-w-2xl">
          <div className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
            03 / Доверие
          </div>
          <h2 className="mt-3 font-mono text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
            Как устроен PROBE
          </h2>
          <p className="mt-3 text-balance text-muted-foreground">
            Две части с разными правилами: инструменты работают офлайн и без
            аккаунта, AI-проверка схем открывается после входа и отправляет
            изображение провайдеру. Отзывов и рейтингов здесь нет.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {FACTS.map(({ icon: Icon, label, text }) => (
            <div key={label} className="rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-md bg-muted text-foreground">
                  <Icon className="size-4" />
                </span>
                <span className="font-mono text-[0.65rem] tracking-[0.12em] uppercase">
                  {label}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  )
}
