import { Cpu, ShieldCheck, WifiOff } from "lucide-react"

import { Reveal } from "@/components/landing/reveal"

const FACTS = [
  {
    icon: ShieldCheck,
    label: "0 запросов при расчёте",
    text: "CRC, кадры Modbus, protobuf и расчёты считаются в браузере: рабочий hex-дамп не уходит на сервер.",
  },
  {
    icon: WifiOff,
    label: "без регистрации",
    text: "Нет аккаунта, подписки и лимита на количество разборов — открыли вкладку и работаете.",
  },
  {
    icon: Cpu,
    label: "4 модуля · один экран",
    text: "Кадр, контрольная сумма и номинал считаются рядом, без переключения между окнами и сервисами.",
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
            Расчёты идут в браузере, на сервер уходит только то, что вы сами
            отправите через форму обратной связи. Отзывов и рейтингов здесь нет.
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
