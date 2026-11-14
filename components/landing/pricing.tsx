import { Check, Minus } from "lucide-react"

import { Reveal } from "@/components/landing/reveal"

const INCLUDED = [
  "Четыре модуля: Protobuf, CRC, Modbus RTU, калькуляторы",
  "Светлая и тёмная темы",
  "Ссылка на расчёт с сохранённым вводом",
  "Без регистрации и ограничения по числу разборов",
]

const NOT_INCLUDED = [
  "Серверное хранение истории расчётов",
  "Интеграции с вашими системами по API",
  "SLA и поддержка по договору",
]

const FAQ = [
  {
    q: "Нужен ли интернет?",
    a: "После загрузки страницы расчёты работают без сети: все вычисления идут в браузере.",
  },
  {
    q: "Куда уходят введённые кадры?",
    a: "Никуда. Hex-дампы обрабатываются локально и не отправляются на сервер; в ссылку попадает только то, что вы сами ввели.",
  },
  {
    q: "Можно ли поделиться расчётом?",
    a: "Да. Нажмите «поделиться» на странице инструментов — ссылка содержит вкладку и текущий ввод.",
  },
  {
    q: "Работает ли на телефоне?",
    a: "Да, начиная с ширины 375 px: вкладки переезжают в горизонтальное меню, таблицы прокручиваются внутри блока.",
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
            Бесплатно, без аккаунта
          </h2>
          <p className="mt-3 text-balance text-muted-foreground">
            Один тариф для всех. Ниже — что входит, чего сознательно нет, и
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
                0 ₽ · навсегда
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
