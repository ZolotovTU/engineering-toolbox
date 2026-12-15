import { Check, Minus } from "lucide-react"

import { Reveal } from "@/components/landing/reveal"

const INCLUDED = [
  "Пять модулей офлайн: Protobuf, CRC, Modbus RTU, калькуляторы, ОУ",
  "AI-проверка схем: 3 проверки в день, PNG/JPG/WebP до 3 МБ",
  "Ограничение изображения: ≤4096 px по стороне и ≤12 Мп",
  "Дневной бюджет 25 000 токенов на пользователя",
  "Светлая и тёмная темы (следуют системной), мобильный layout, PWA-оболочка",
]

const NOT_INCLUDED = [
  "Платные тарифы и SLA",
  "PDF-схемы и хранение изображений",
  "Командные пространства и история проверок",
]

const FAQ = [
  {
    q: "Нужен ли аккаунт?",
    a: "Для инструментов — нет: откройте /tools и считайте. AI-проверка схем требует входа по email и паролю.",
  },
  {
    q: "Какие данные уходят на сервер?",
    a: "Только облачная часть: профиль и загруженное изображение схемы для анализа. Изображение не сохраняется, в журнале остаются метаданные; hex-дампы из инструментов остаются в браузере.",
  },
  {
    q: "Куда уходит схема для проверки?",
    a: "На сервер PROBE и к AI-провайдеру для анализа. Ключ провайдера хранится только на сервере; ответ проверяется по строгой JSON-схеме, лимит — 3 проверки в день.",
  },
  {
    q: "Можно ли поделиться расчётом?",
    a: "Да. Нажмите «поделиться» на странице инструментов: ссылка содержит вкладку и текущий ввод.",
  },
  {
    q: "Работает ли на телефоне?",
    a: "Да, начиная с 375 px: вкладки переезжают в горизонтальное меню, таблицы прокручиваются внутри блока.",
  },
]

export function LandingPricing() {
  return (
    <section className="border-t">
      <Reveal className="mx-auto w-full max-w-5xl px-6 py-20">
        <div className="max-w-2xl">
          <div className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
            04 / Цены и вопросы
          </div>
          <h2 className="mt-3 font-mono text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
            Бесплатно: инструменты и проверка схем
          </h2>
          <p className="mt-3 text-balance text-muted-foreground">
            Платных тарифов пока нет. Ниже: что входит, чего сознательно нет, и
            ответы на частые вопросы.
          </p>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[0.65rem] tracking-[0.12em] text-muted-foreground uppercase">
                тариф
              </span>
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                0 ₽ · без подписки
              </span>
            </div>
            <p className="mt-3 font-mono text-3xl font-medium tracking-tight">
              Бесплатно
            </p>
            <ul className="mt-4 flex flex-col gap-2">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t pt-4">
              <span className="font-mono text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">
                нет
              </span>
              <ul className="mt-2 flex flex-col gap-1.5">
                {NOT_INCLUDED.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <Minus className="mt-0.5 size-4 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5">
            <span className="font-mono text-[0.65rem] tracking-[0.12em] text-muted-foreground uppercase">
              вопросы
            </span>
            <div className="mt-2">
              {FAQ.map(({ q, a }) => (
                <details
                  key={q}
                  className="group border-b py-3 last:border-b-0"
                >
                  <summary className="cursor-pointer list-none font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <span className="mr-2 font-mono text-xs text-muted-foreground">
                      +
                    </span>
                    {q}
                  </summary>
                  <p className="mt-2 pl-5 text-sm text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
