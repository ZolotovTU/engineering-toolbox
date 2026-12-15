import Link from "next/link"
import { ArrowRight, MessageSquare } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/landing/reveal"

export function LandingCta() {
  return (
    <section className="border-t">
      <Reveal className="mx-auto w-full max-w-3xl px-6 py-20 text-center">
        <div className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
          05 / Обратная связь
        </div>
        <h2 className="mt-3 font-mono text-2xl font-medium tracking-[-0.03em] text-balance sm:text-3xl">
          Нашли баг или нужен новый модуль?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-balance text-muted-foreground">
          Напишите, что не сработало и что ожидали увидеть. Сообщение уходит
          напрямую владельцу продукта, без тикет-системы. Нужна новая функция
          или нашлась ошибка в проверке схем — тоже пишите.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button
            nativeButton={false}
            size="lg"
            className="h-10 px-5 text-sm"
            render={
              <Link href="/feedback">
                <MessageSquare />
                Написать
                <ArrowRight />
              </Link>
            }
          />
          <Button
            nativeButton={false}
            size="lg"
            variant="outline"
            className="h-10 px-5 text-sm"
            render={<Link href="/tools">Открыть инструменты</Link>}
          />
          <Button
            nativeButton={false}
            size="lg"
            variant="outline"
            className="h-10 px-5 text-sm"
            render={<Link href="/schematic">Проверка схем</Link>}
          />
        </div>
        <p className="mt-5 font-mono text-[0.65rem] text-muted-foreground">
          ответ в течение рабочего дня · без рассылок
        </p>
      </Reveal>
    </section>
  )
}
