import Link from "next/link"
import { ArrowRight, Check, Wrench } from "lucide-react"

import { AppPreview } from "@/components/landing/app-preview"
import { Button } from "@/components/ui/button"

const HIGHLIGHTS = [
  "Без регистрации",
  "Данные не покидают браузер",
  "Работает в тёмной теме",
]

export function LandingHero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <header className="fixed inset-x-0 top-4 z-50 mx-auto w-fit">
        <div className="flex items-center gap-3 rounded-full bg-background/70 py-1.5 pr-1.5 pl-2 shadow-sm ring-1 ring-foreground/10 backdrop-blur">
          <Link href="/" className="flex items-center gap-2 px-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Wrench className="size-3.5" />
            </span>
            <span className="text-sm font-medium">Инженерный комбайн</span>
          </Link>
          <Button
            nativeButton={false}
            size="sm"
            render={
              <Link href="/tools">
                Открыть
                <ArrowRight />
              </Link>
            }
          />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col items-center px-6 pt-32 pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Protobuf · CRC · Modbus RTU · Калькуляторы
        </div>

        <h1 className="mt-6 max-w-3xl font-heading text-4xl font-medium tracking-tight text-balance sm:text-6xl">
          Инженерный комбайн
        </h1>

        <p className="mt-5 max-w-2xl text-base text-balance text-muted-foreground sm:text-lg">
          Декодер protobuf, контрольные суммы, разбор кадров Modbus RTU и
          электронные расчёты — в одном окне. Всё считается локально в браузере.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button
            nativeButton={false}
            size="lg"
            className="h-10 px-5 text-sm"
            render={
              <Link href="/tools">
                Открыть инструменты
                <ArrowRight />
              </Link>
            }
          />
          <Button
            nativeButton={false}
            size="lg"
            variant="outline"
            className="h-10 px-5 text-sm"
            render={<Link href="#features">Что внутри</Link>}
          />
        </div>

        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          {HIGHLIGHTS.map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <Check className="size-3.5 text-primary" />
              {item}
            </li>
          ))}
        </ul>

        <AppPreview />
      </div>
    </section>
  )
}
