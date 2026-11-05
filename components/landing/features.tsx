import Link from "next/link"
import { Binary, Cable, Calculator, Hash, type LucideIcon } from "lucide-react"

const FEATURES: {
  icon: LucideIcon
  title: string
  description: string
}[] = [
  {
    icon: Binary,
    title: "Protobuf wire decoder",
    description:
      "Разбор tag/varint и wire types 0/1/2/5, дерево интерпретаций, 64-битные значения через BigInt.",
  },
  {
    icon: Hash,
    title: "CRC и контрольные суммы",
    description:
      "Девять алгоритмов: CRC-16/Modbus, ARC, CCITT, XMODEM, CRC-32, суммы, XOR и LRC.",
  },
  {
    icon: Cable,
    title: "Modbus RTU",
    description:
      "Разбор кадров 0x01–0x06 с проверкой CRC, таблица полей и кодировщик запросов.",
  },
  {
    icon: Calculator,
    title: "Электронные калькуляторы",
    description:
      "Закон Ома, делитель напряжения, LED с рядами Е24, RC-цепь и цветовая маркировка.",
  },
]

export function LandingFeatures() {
  return (
    <section id="features" className="border-t">
      <div className="mx-auto w-full max-w-5xl px-6 py-20">
        <div className="max-w-2xl">
          <h2 className="font-heading text-2xl font-medium tracking-tight sm:text-3xl">
            Четыре инструмента — один экран
          </h2>
          <p className="mt-3 text-balance text-muted-foreground">
            Вкладки сохраняют введённые данные при переключении, поэтому можно
            разбирать кадр и параллельно считать CRC, не теряя контекст.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Link
              key={title}
              href="/tools"
              className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary/40"
            >
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4.5" />
              </div>
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {description}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
