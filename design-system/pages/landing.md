# Page Spec — Landing `/`

**Файлы:** `app/page.tsx`, `components/landing/*`
**Density:** 6/10 · **Variance:** 4/10 · **Motion:** 2/10
**Цель:** за одно экранное знакомство объяснить, что это за инструмент, и
увести в `/tools`.

## 1. Аудитория и сообщение

Embedded-разработчик или электронщик, который пришёл проверить кадр, CRC или
пересчитать номинал. Ему не нужен маркетинговый лендинг — нужен быстрый ответ
«что здесь есть и где открыть».

Главное сообщение: **четыре инженерных инструмента в одном окне, локально,
без регистрации.**

## 2. Порядок секций

```text
Pill-header (fixed)
Hero
  eyebrow → H1 → описание → CTA ×2 → преимущества → AppPreview
Bento «Четыре инструмента — один экран»
Footer
```

## 3. Pill-header

- `fixed inset-x-0 top-4 z-50 mx-auto w-fit`
- Контейнер: `flex items-center gap-3 rounded-full bg-background/70 py-1.5 pr-1.5 pl-2 shadow-sm ring-1 ring-foreground/10 backdrop-blur`
- Логотип: нейтральный квадрат `bg-foreground text-background`, иконка `Wrench`.
- Название: `font-mono text-xs font-medium tracking-tight`.
- CTA: `Button size="sm"` → `/tools`.
- Focus: `focus-visible:ring-2 focus-visible:ring-ring`.

## 4. Hero

Контейнер: `mx-auto flex w-full max-w-5xl flex-col items-center px-6 pt-32 pb-20 text-center`.

Фон: декоративная сетка 56×56 px, `var(--border)`, радиальная маска
`ellipse 80% 60% at 50% 0%`, `aria-hidden`.

| Элемент | Спецификация |
|---|---|
| Eyebrow | `font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground`, точка `bg-primary` |
| H1 | `font-mono text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.04em] text-balance`, max-w-3xl |
| Описание | `text-base sm:text-lg text-muted-foreground text-balance`, max-w-2xl |
| CTA primary | `Button size="lg" className="h-10 px-5 text-sm"` → `/tools` |
| CTA secondary | `variant="outline"` → `#features` |
| Преимущества | `font-mono text-[0.7rem] text-muted-foreground`, иконка `Check` в `text-primary` |

Текст:

- H1: «Инженерный комбайн».
- Описание: «Декодер protobuf, контрольные суммы, разбор кадров Modbus RTU и
  электронные расчёты — в одном окне. Всё считается локально в браузере».
- Преимущества: «Без регистрации», «Данные не покидают браузер»,
  «Работает в тёмной теме».

## 5. AppPreview

Декоративный мокап окна комбайна, `aria-hidden`.

- `rounded-2xl border bg-card shadow-xl shadow-foreground/5`.
- Chrome: три нейтральные точки `bg-foreground/15…35`, заголовок
  `engineering-toolbox / CRC` моно 0.65 rem.
- Sidebar: вкладки моно, активная — `bg-foreground/5 text-foreground`.
- Контент: входные байты `01 03 00 00 00 02`, статус `CRC: OK`, таблица
  BE/LE с реальными значениями.
- Мокап не является скриншотом и не должен содержать внешних изображений.

## 6. Bento

Секция: `border-t`, контейнер `max-w-5xl px-6 py-20`.

Шапка:

- микро-метка `02 / Инструменты`;
- H2 `font-mono text-2xl sm:text-3xl tracking-[-0.03em]`;
- описание `text-muted-foreground`;
- метаданные `4 модуля · 0 серверных вызовов` моно 0.65 rem.

Сетка: `grid gap-4 sm:grid-cols-2 lg:auto-rows-[minmax(11rem,auto)] lg:grid-cols-4`.

| Карточка | Span | Превью |
|---|---|---|
| Protobuf | `sm:col-span-2 lg:row-span-2` | три строки hex → интерпретация |
| CRC | `sm:col-span-2` | три алгоритма + BE/LE |
| Modbus RTU | — | кадр + `CRC OK` |
| Калькуляторы | — | `5 В / 250 Ом → 20 мА` |

Анатомия карточки:

```text
┌ rounded-xl border bg-card p-5 ────────────────────┐
│ 01 / PROTOBUF                     [icon]          │
│ Protobuf wire decoder                             │
│ Описание…                                         │
│ [mini preview, aria-hidden]                       │
└───────────────────────────────────────────────────┘
```

- Hover: `hover:border-foreground/20`; без сдвигов и теней.
- Focus: `focus-visible:ring-2 focus-visible:ring-ring`.
- Иконки: `bg-muted text-foreground`, lucide.
- Вся карточка — ссылка на `/tools`.

## 7. Footer

- `border-t`, контейнер `max-w-5xl px-6 py-8`.
- Текст моно 0.7 rem, muted.
- Ссылка «Перейти к инструментам» → `/tools`, focus-ring.

## 8. Адаптив

| Ширина | Поведение |
|---|---|
| 375 | H1 `text-4xl`, CTA в колонку при необходимости, bento 1 колонка, мокап скроллится внутри |
| 640 | bento 2 колонки, Protobuf и CRC на всю ширину |
| 1024 | bento 4 колонки, Protobuf 2×2, H1 `text-6xl` |
| 1440 | контент ограничен `max-w-5xl`, лишнее — воздух |

## 9. Доступность

- Все ссылки и CTA — настоящие `href`, не `#link`.
- Мокап и превью — `aria-hidden`.
- Контраст текста ≥ 4.5:1 в обеих темах.
- Клавиатурный обход: header → CTA → карточки → footer.
- `prefers-reduced-motion`: без переходов, влияющих на восприятие.

## 10. Чек-лист

- [ ] H1 и H2 набраны моно, описания — Roboto.
- [ ] Изумруд только у CTA и `CRC: OK`.
- [ ] Нет внешних изображений и blur-подсветок.
- [ ] Bento spans совпадают с таблицей.
- [ ] Проверены light/dark и 375/768/1024/1440.
- [ ] Все ссылки ведут на `/tools` или якорь `#features`.
