# DESIGN.md — дизайн-система «PROBE»

Краткий обзор визуального стиля проекта. Детальная реализация и контракт:

- `engineering-toolbox/design-system/MASTER.md` — токены, компоненты;
- `engineering-toolbox/design-system/pages/landing.md` — лендинг `/`;
- `engineering-toolbox/design-system/pages/tools.md` — инструмент `/tools`;
- `engineering-toolbox/design-system/tokens.json` — машиночитаемые токены.

При расхождении приоритет у `design-system/`. Статус и история решений — в
`MEMORY.md`, требования — в `TZ.md`.

## 1. Направление

**Terminal Precision + Bento** — минимализм Swiss с инженерными акцентами:

- данные, метки и элементы управления набраны моноширинным шрифтом;
- длинные описания — обычным sans-serif;
- `primary` используется для CTA, `success` — для статусов OK;
- структура — тонкие бордеры, сетка, компактные карточки;
- 3D-плата — акцент hero только на desktop, со статичным fallback;
  цвета компонентов берутся из STEP, бесцветные оболочки — медь,
  шелкография и графит;
- обе темы (light/dark) равноправны;
- никаких декоративных градиентов, blur и «маркетингового» глянца.

## 2. Стек

- Next.js 16 (App Router), React 19, TypeScript.
- Tailwind CSS v4, shadcn/ui (`base-mira`, baseColor `mist`), Base UI.
- Иконки — lucide (единая линейная семья, без emoji).
- Шрифты — `next/font/google` в `app/layout.tsx`.

## 3. Шрифты

| Роль           | Шрифт                        | Где                                    |
| -------------- | ---------------------------- | -------------------------------------- |
| Display / H1   | JetBrains Mono               | hero-заголовок                         |
| H2 / section   | JetBrains Mono               | заголовки секций                       |
| UI / метки     | JetBrains Mono               | кнопки, бейджи, табы, подписи полей    |
| Данные         | JetBrains Mono               | hex, CRC, таблицы, кадры               |
| Длинный текст  | Roboto (`--font-sans`)       | описания, абзацы                       |
| Legacy heading | Noto Sans (`--font-heading`) | резерв, в новых блоках не использовать |

Правила:

- JetBrains Mono подключён с `subsets: ["latin", "cyrillic"]`.
- `html { font-size: 120% }` — глобальный масштаб, не переопределять в компонентах.
- Моно-метки: `font-mono text-[0.6rem] uppercase` (без дополнительного
  межбуквенного интервала).
- Таблицы: `font-mono text-xs`, шапка — `uppercase`.
- Длинные абзацы никогда не набирать моноширинным.

## 4. Цветовые токены

Семантические OKLCH-переменные в `app/globals.css`, доступ через Tailwind
(`bg-background`, `text-muted-foreground`, `border-border` и т.д.).
Хардкод цветов в компонентах запрещён.

| Токен                  | Light                        | Dark                         |
| ---------------------- | ---------------------------- | ---------------------------- |
| `--background`         | `oklch(1 0 0)`               | `oklch(0.148 0.004 228.8)`   |
| `--foreground`         | `oklch(0.148 0.004 228.8)`   | `oklch(0.987 0.002 197.1)`   |
| `--card`               | `oklch(1 0 0)`               | `oklch(0.218 0.008 223.9)`   |
| `--primary`            | `oklch(0.508 0.118 165.612)` | `oklch(0.432 0.095 166.913)` |
| `--primary-foreground` | `oklch(0.979 0.021 166.113)` | `oklch(0.979 0.021 166.113)` |
| `--muted`              | `oklch(0.963 0.002 197.1)`   | `oklch(0.275 0.011 216.9)`   |
| `--muted-foreground`   | `oklch(0.56 0.021 213.5)`    | `oklch(0.723 0.014 214.4)`   |
| `--border`             | `oklch(0.925 0.005 214.3)`   | `oklch(1 0 0 / 10%)`         |
| `--input`              | `oklch(0.925 0.005 214.3)`   | `oklch(1 0 0 / 15%)`         |
| `--ring`               | `oklch(0.723 0.014 214.4)`   | `oklch(0.56 0.021 213.5)`    |
| `--destructive`        | `oklch(0.577 0.245 27.325)`  | `oklch(0.704 0.191 22.216)`  |

Правила использования:

- `primary` — только primary CTA, активный режим.
- `success` — статусы `OK`, успешный self-test, галочки преимуществ.
- `destructive` — ошибки, битый CRC, провал self-test.
- `muted` / `card` — фон панелей и вторичных элементов.
- `foreground` — данные и основной текст.
- Не использовать изумруд для декоративных иконок, фонов и границ.

## 5. Радиусы и сетка

- `--radius: 0.625rem`; `rounded-md` — контролы, `rounded-xl` — карточки и
  панели, `rounded-full` — бейджи и pill-header.
- Контент лендинга: `max-w-5xl`, горизонтальные отступы `px-6`.
- Контент инструмента: `max-w-3xl`, `p-6`.
- Внутренние отступы: `p-4` — панели инструментов, `p-5` — карточки лендинга.
- Вертикальный ритм: `gap-4` между панелями, `py-20` между секциями лендинга.
- Декоративная сетка hero: 56×56 px, радиальная маска сверху.

## 6. Компоненты

### Button (`components/ui/button.tsx`)

- База: `font-mono`, `rounded-md`, видимый `focus-visible` ring.
- `default` / `outline` / `secondary` — тёмная кнопка (`bg-button`) с
  изумрудным hover (`hover:bg-primary`); `active` — выбранный режим
  (постоянный изумруд); `ghost` — служебные действия (копирование).
- Размеры: `xs` — утилитарные кнопки в таблицах, `sm` — компактные действия,
  `lg` — hero CTA (с `h-10 px-5 text-sm`).

### Badge (`components/ui/badge.tsx`)

- База: `font-mono`, `rounded-full`.
- `default` — статус OK; `secondary` — нейтральная метка; `destructive` — ошибка.
- Смысл не передаётся только цветом: текст всегда содержит `OK` / `BAD` / `FAIL`.

### Input / Textarea (`components/ui/input.tsx`, `textarea.tsx`)

- База: `font-mono`, `rounded-md`, `focus-visible:ring-2`.
- Подпись всегда видима над полем, placeholder — не замена подписи.
- Ошибки — `role="alert"`, цвет `destructive`.

### Tabs (`components/ui/tabs.tsx`, `components/tool-hub.tsx`)

- Вертикальное меню слева, `w-44`, `font-mono`.
- На ширине < 768 px — горизонтальное меню с прокруткой над контентом
  (`useSyncExternalStore` + `matchMedia`, без hydration mismatch).
- Панели `keepMounted`, состояние вкладок сохраняется.
- Контент вкладки — набор `ToolPanel`.

### ToolPanel (`components/tool-panel.tsx`)

Единый каркас секции инструмента:

```tsx
<ToolPanel index="01" title="Разбор кадра">
  …
</ToolPanel>
```

- `rounded-xl border bg-card p-4`, `flex flex-col gap-3`.
- Шапка: номер `01` + моно-заголовок.
- Используется во всех вкладках: Protobuf, CRC, Modbus, калькуляторы.

### Карточки лендинга

- База: `rounded-xl border bg-card p-5`, hover `border-foreground/20`.
- Focus: `focus-visible:ring-2 focus-visible:ring-ring`.
- Иконка — нейтральный квадрат `bg-muted text-foreground`.
- Bento-сетка: Protobuf 2×2, CRC 2×1, Modbus 1×1, калькуляторы 1×1.

### Pill-header

- `fixed top-4`, `rounded-full`, `bg-background/70`, `backdrop-blur`, ring.
- Внутри: нейтральный логотип-квадрат, моно-название, кнопка «Инструменты»
  (единое название CTA во всём продукте).

### Таблицы

- `font-mono text-xs`, разделители `border-border/30…60`.
- Шапка: `font-mono text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground`.
- Числовые значения выравниваются вправо, текстовые — влево.

## 7. Паттерны страниц

### Лендинг `/`

1. Pill-header.
2. Hero: eyebrow → H1 (mono) → описание → «Что внутри» → преимущества → мокап
   окна. Навигационные кнопки «Инструменты» и «Проверка схем» находятся в
   pill-header.
3. Bento-секция «Четыре инструмента в одном окне».
4. Футер с переходом в `/tools`.

### Инструмент `/tools`

1. Ссылка «На главную».
2. Заголовок + строка `4 модуля · локальный расчёт` + статус `local · no server`.
3. Вертикальные вкладки.
4. Внутри вкладки — `ToolPanel` с номером и заголовком.

### Статусы

- `CRC: OK`, `self-test: OK` — `primary`.
- `CRC: BAD`, `FAIL`, ошибки валидации — `destructive`.
- Нейтральные метки (тип кадра, режим) — `secondary` / `outline`.

## 8. Движение

- Микро-взаимодействия — CSS: 150–250 мс, только цвет, граница, прозрачность.
- Появление секций лендинга — Motion (`once`, `y ≤ 16 px`, 300–500 мс);
  сцена заголовка hero — GSAP (`SplitText` + `ScrollTrigger`, ≤ 15 %).
- Никаких сдвигов layout и «прыгающих» hover-масштабов.
- `prefers-reduced-motion`: контент виден сразу, GSAP-сцена не создаётся,
  3D заменяется PNG. В `/tools` анимаций входа нет.

## 9. Доступность

- Каждый интерактивный элемент имеет видимый `focus-visible` ring.
- Контраст текста ≥ 4.5:1 в обеих темах.
- Поля имеют видимые labels; ошибки объявляются через `role="alert"`.
- Декоративные мокапы и превью помечены `aria-hidden`.
- Порядок табуляции совпадает с визуальным.
- Иконки — только векторные (lucide), emoji как иконки запрещены.

## 10. Do / Don't

| Do                                | Don't                                              |
| --------------------------------- | -------------------------------------------------- |
| Моно для данных, меток, контролов | Моно для длинных абзацев                           |
| Изумруд для CTA и `OK`            | Изумруд для декора и фонов                         |
| Семантические токены              | Хардкод `#hex` / `bg-blue-500`                     |
| `rounded-xl` для карточек         | Смешивать радиусы без причины                      |
| Обе темы проверять отдельно       | Предполагать, что light-значения подойдут для dark |
| `role="alert"` для ошибок         | Показывать ошибку только цветом                    |
| lucide-иконки                     | Emoji вместо иконок                                |

## 11. Карта файлов

| Файл                                       | Ответственность                                         |
| ------------------------------------------ | ------------------------------------------------------- |
| `app/globals.css`                          | токены, темы, шрифтовой масштаб                         |
| `app/layout.tsx`                           | шрифты, metadata, `lang="ru"`                           |
| `app/page.tsx`                             | лендинг                                                 |
| `app/tools/page.tsx`                       | страница инструмента                                    |
| `app/feedback/page.tsx`                    | форма обратной связи (MVP)                              |
| `app/api/feedback/route.ts`                | серверная отправка заявки                               |
| `components/landing/*`                     | hero, bento, footer, мокап окна, 3D-плата               |
| `public/models/`                           | `pcb.glb` (meshopt) и `pcb-color.png` (fallback)        |
| `components/tool-hub.tsx`                  | вкладки                                                 |
| `components/tool-panel.tsx`                | каркас секции инструмента                               |
| `components/tabs/*`                        | Protobuf, CRC, Modbus, калькуляторы                     |
| `components/ui/*`                          | shadcn-примитивы (Button, Badge, Input, Textarea, Tabs) |
| `components/hex-probe.tsx`, `si-probe.tsx` | демо утилит                                             |

## 12. Проверки перед сдачей

```powershell
cd engineering-toolbox
npm run lint
npm run typecheck
npm run build
```

- Проверить `/` и `/tools` в light и dark.
- Проверить 375 / 768 / 1024 / 1440 px.
- Пройти по интерфейсу только с клавиатуры.
- Убедиться, что состояние вкладок не теряется при переключении.
