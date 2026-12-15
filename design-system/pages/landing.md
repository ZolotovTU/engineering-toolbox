# Page Spec — Landing `/`

> **Обновление 2026-12-16.** Облачная часть теперь — «Проверка схем»
> (`/schematic`) вместо «Библиотеки» (`/library`); карточка bento — «AI-проверка
> схем», в ценах/FAQ — 3 проверки в день и 25 000 токенов. Структура, токены и
> типографика без изменений; актуальные формулировки — в `components/landing/`.

**Файлы:** `app/page.tsx`, `components/landing/*`
**Density:** 6/10 · **Variance:** 4/10 · **Motion:** 2/10
**Цель:** за одно экранное знакомство объяснить, что это за продукт, и увести
в `/tools` (офлайн-инструменты) или `/library` (облачная библиотека).

## 1. Аудитория и сообщение

Embedded-разработчик или электронщик, который пришёл проверить кадр, CRC или
пересчитать номинал. Ему не нужен маркетинговый лендинг — нужен быстрый ответ
«что здесь есть и где открыть».

Главное сообщение: **четыре инженерных инструмента офлайн и облачная
библиотека: справочник, карты регистров и ответы по документации с цитатами.**
Инструменты — без регистрации, библиотека — после входа.

## 2. Порядок секций

```text
Pill-header (fixed: PROBE · Библиотека · Открыть)
Hero (desktop: текст слева + 3D-плата справа)
  eyebrow → H1 → описание → CTA ×3 → преимущества
AppPreview (по центру под hero)
Bento «Четыре инструмента и библиотека»
Доверие «Как устроен PROBE» (факты, без отзывов)
Цены / FAQ (что входит, чего нет)
Заявка (CTA + форма или переход на /feedback)
Footer
```

Порядок соответствует курсу «MVP и Landing Page»: hero → польза → доверие →
цены → заявка. Секции доверия и цен наполняются только проверяемыми фактами:
локальный расчёт инструментов, вход для библиотеки, правила доступа, цитаты AI.

## 3. Pill-header

- `fixed inset-x-0 top-4 z-50 mx-auto w-fit`
- Контейнер: `flex items-center gap-3 rounded-full bg-background/70 py-1.5 pr-1.5 pl-2 shadow-sm ring-1 ring-foreground/10 backdrop-blur`
- Логотип: нейтральный квадрат `bg-foreground text-background`, иконка `Wrench`.
- Название: `font-mono text-xs font-medium tracking-tight`.
- CTA: `Button size="sm"` → `/tools`; текстовая ссылка `Библиотека` → `/library`.
- Focus: `focus-visible:ring-2 focus-visible:ring-ring`.

## 4. Hero

Desktop-контейнер: `mx-auto grid w-full max-w-5xl gap-10 px-6 pt-32 pb-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center`.
Левая колонка — текст, правая — `PcbVisual`. На мобильном сетка в одну
колонку, текст по центру, 3D скрыт.

Фон: декоративная сетка 56×56 px, `var(--border)`, радиальная маска
`ellipse 80% 60% at 50% 0%`, `aria-hidden`.

| Элемент       | Спецификация                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Eyebrow       | `font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground`, точка `bg-success`   |
| H1            | `font-mono text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.04em] text-balance`, max-w-xl |
| Описание      | `text-base sm:text-lg text-muted-foreground text-balance`, max-w-xl                                |
| CTA primary   | `Button size="lg" className="h-10 px-5 text-sm"` → `/tools`                                        |
| CTA secondary | `variant="outline"` → `#features`                                                                  |
| CTA library   | `variant="outline"` → `/library`                                                                   |
| Выравнивание  | mobile — центр, desktop — `lg:text-left` / `lg:justify-start`                                      |
| Преимущества  | `font-mono text-[0.7rem] text-muted-foreground`, иконка `Check` в `text-success`                   |

Текст:

- H1: PROBE.
- Описание: «Hex, контрольные суммы, кадры Modbus RTU и электронные расчёты —
  локально в браузере. Справочник, карты регистров и ответы по документации —
  в облаке после входа».
- Преимущества: «Инструменты без входа», «Расчёты не уходят на сервер»,
  «Работает в тёмной теме».

## 5. AppPreview

Декоративный мокап окна инструмента, `aria-hidden`, по центру под hero
(`mx-auto w-full max-w-3xl`).

- `rounded-2xl border bg-card shadow-xl shadow-foreground/5`.
- Chrome: три нейтральные точки `bg-foreground/15…35`, заголовок
  `engineering-toolbox / CRC` моно 0.65 rem.
- Sidebar: вкладки моно, активная — `bg-foreground/5 text-foreground`.
- Контент: входные байты `01 03 00 00 00 02`, статус `CRC: OK` в `success`,
  таблица BE/LE с реальными значениями.
- На < 640 px колонка BE скрыта, таблица показывает алгоритм и LE.
- Мокап не является скриншотом и не должен содержать внешних изображений.

## 5a. PcbVisual

Декоративная 3D-модель печатной платы, `aria-hidden`.

- Только `≥ 1024 px`; на мобильном не рендерится.
- `three` + `@react-three/fiber`, один canvas, `dpr [1, 1.5]`.
- Модель: `public/models/pcb.glb` — 1.14 МБ, 75 678 треугольников,
  14 материалов, meshopt.
- Цвета компонентов — из STEP AP242; бесцветные оболочки — медь
  `#b08d57`, шелкография `#e5e7eb`, графит `#1f2937`. Маска платы —
  тёмно-зелёная из STEP.
- Материалы заданы в GLB; рантайм их не переопределяет.
- Вращение ~0.18 рад/с; пауза через `IntersectionObserver` вне экрана.
- `prefers-reduced-motion` или нет WebGL → `public/models/pcb-color.png`
  (146 КБ, прозрачный фон).
- Без теней, текстур, bloom и постобработки, ACES tone mapping.
- Исходники `resourse/Plate.stp` (34 МБ) и `Plate.stl` (37 МБ) не
  коммитятся; в git только оптимизированный GLB и PNG.

## 6. Bento

Секция: `border-t`, контейнер `max-w-5xl px-6 py-20`.

Шапка:

- микро-метка `02 / Инструменты`;
- H2 `font-mono text-2xl sm:text-3xl tracking-[-0.03em]`;
- описание `text-muted-foreground`;
- метаданные `4 модуля офлайн · библиотека по входу` моно 0.65 rem.

Сетка: `grid gap-4 sm:grid-cols-2 lg:auto-rows-[minmax(11rem,auto)] lg:grid-cols-4`.

| Карточка     | Span                          | Превью                         |
| ------------ | ----------------------------- | ------------------------------ |
| Protobuf     | `sm:col-span-2 lg:row-span-2` | три строки hex → интерпретация |
| CRC          | `sm:col-span-2`               | три алгоритма + BE/LE          |
| Modbus RTU   | —                             | кадр + `CRC OK`                |
| Калькуляторы | —                             | `5 В / 250 Ом → 20 мА`         |
| Библиотека   | `sm:col-span-2 lg:col-span-4` | `E24 · IEC 60063`, `источник`  |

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
- Вся карточка — ссылка: инструменты → `/tools`, библиотека → `/library`.

## 6a. Доверие (MVP)

- `border-t`, контейнер `max-w-5xl px-6 py-20`.
- Микро-метка `03 / Доверие`, H2 моно «Как устроен PROBE», ниже — три факта в
  `sm:grid-cols-3`, `gap-4`.
- Иконки набора «статус»: `WifiOff`, `Database`, `Sparkles` — офлайн-расчёт,
  облачное хранение, AI по источникам.
- Формат факта: mono-метка + одно предложение Roboto.
  1. `инструменты — в браузере` — «CRC, кадры Modbus, protobuf и расчёты
     считаются локально; hex-дамп не уходит на сервер».
  2. `библиотека — по входу` — «Справочник и карты регистров в облаке; свои
     карты видите только вы, чужие — лишь опубликованные».
  3. `AI — только по источникам` — «Ответ по загруженным выжимкам с цитатой;
     вопрос и найденные фрагменты уходят провайдеру, ключ — на сервере».
- Запрещено: выдуманные отзывы, логотипы клиентов, цифры пользователей,
  «доверяют N компаний».

## 6b. Цены и FAQ (MVP)

- `border-t`, `max-w-5xl px-6 py-20`.
- Микро-метка `04 / Цены`, H2 «Бесплатно: инструменты и библиотека».
- Одна карточка `rounded-xl border bg-card p-5`:
  что входит (4 офлайн-модуля, справочник 46 записей, карты регистров,
  AI 20 вопросов/час, обе темы), чего нет (платные тарифы/SLA, командные
  пространства, хранение чужих PDF).
- FAQ — 5 вопросов в `details/summary`: «Нужен ли аккаунт?», «Какие данные
  уходят на сервер?», «Куда уходит вопрос к AI?», «Можно ли поделиться
  расчётом?», «Работает ли на телефоне?». Ответы — только факты проекта.

## 6c. Заявка (MVP)

- `border-t`, `max-w-3xl px-6 py-20`, по центру.
- H2 «Нашли баг или нужен модуль?» + `Button size="lg"` → `/feedback`,
  вторичные — `/tools` и `/library`.
- Под кнопкой — моно 0.65 rem: `ответ в течение рабочего дня · без рассылок`.
- Инлайн-формы на лендинге нет: одна форма на `/feedback`, чтобы не дублировать
  валидацию и состояния.

## 6d. Движение (Motion + GSAP)

- Reveal секций — `motion` в обёртке `components/landing/reveal.tsx`:
  `initial {opacity:0, y:16}`, `whileInView {opacity:1, y:0}`,
  `viewport {once:true, amount:0.3}`, `duration 0.45`, `easeOut`.
- Hero-заголовок — GSAP `SplitText` по строкам (`yPercent 100`, stagger 0.08)
  и параллакс текстовой колонки `yPercent -15` на `ScrollTrigger` (scrub).
- Всё внутри `prefers-reduced-motion: no-preference`; при reduced-motion
  элементы сразу видимы. SSR не отдаёт постоянный `opacity: 0`.
- На мобильном каскад не длиннее 3 элементов.

## 7. Footer

- `border-t`, контейнер `max-w-5xl px-6 py-8`.
- Текст моно 0.7 rem, muted.
- Ссылки «Справочник» → `/library`, «Обратная связь» → `/feedback`,
  «Открыть инструменты» → `/tools`, focus-ring.

## 8. Адаптив

| Ширина | Поведение                                                                                      |
| ------ | ---------------------------------------------------------------------------------------------- |
| 375    | H1 `text-4xl`, текст по центру, 3D скрыт, bento 1 колонка, AppPreview показывает алгоритм + LE |
| 640    | bento 2 колонки, Protobuf и CRC на всю ширину, AppPreview показывает BE + LE                   |
| 1024   | hero 2 колонки, 3D-плата справа, bento 4 колонки, Protobuf 2×2                                 |
| 1440   | контент ограничен `max-w-5xl`, лишнее — воздух                                                 |

## 9. Доступность

- Все ссылки и CTA — настоящие `href`, не `#link`.
- Мокап и превью — `aria-hidden`.
- Контраст текста ≥ 4.5:1 в обеих темах.
- Клавиатурный обход: header → CTA → карточки → footer.
- `prefers-reduced-motion`: без переходов, влияющих на восприятие.

## 10. Чек-лист

- [ ] H1 и H2 набраны моно, описания — Roboto.
- [ ] `primary` только у CTA, `success` — у `CRC: OK` и галочек.
- [ ] 3D-плата только на desktop; reduced-motion/без WebGL → PNG.
- [ ] Нет внешних изображений и blur-подсветок.
- [ ] Bento spans совпадают с таблицей.
- [ ] Проверены light/dark и 375/768/1024/1440.
- [ ] Все ссылки ведут на `/tools`, `/library`, `/feedback` или якорь `#features`.
