# MASTER — глобальная дизайн-система

**Проект:** PROBE
**Версия:** 1.1
**Обновлено:** 2026-11-14
**Область:** лендинг `/`, инструмент `/tools`, форма `/feedback`

## 1. Контекст

Локальный веб-инструмент для embedded-разработчиков и электронщиков:
protobuf wire decoder, CRC/контрольные суммы, разбор кадров Modbus RTU,
электронные калькуляторы. Без регистрации. Расчёты идут в браузере; на сервер
уходит только то, что пользователь сам отправит через форму обратной связи.

Отсюда характер интерфейса:

- точность и предсказуемость важнее декора;
- данные и единицы измерения — главный визуальный слой;
- высокая плотность в рабочей части и воздух на лендинге;
- обе темы обязательны: инструментом пользуются и днём, и ночью.

## 2. Направление

**Terminal Precision + Bento**

| Параметр      | Значение                          |
| ------------- | --------------------------------- |
| Базовый стиль | Minimalism & Swiss Style          |
| Вторичный     | Bento Box Grid (только лендинг)   |
| Variance      | 4/10 — balanced                   |
| Motion        | 2/10 — subtle                     |
| Density       | 6/10 — лендинг; 8/10 — инструмент |

Отличия от дефолта `ui-ux-pro-max` и причины:

| Дефолт скилла                            | В проекте                           | Причина                                                                                        |
| ---------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Dark Mode (OLED), light не рекомендуется | Light + dark равноправны            | Инструмент должен работать в обеих темах                                                       |
| Primary — slate, accent — green          | Primary — emerald, accent совпадает | Сохранён существующий бренд проекта                                                            |
| Body — IBM Plex Sans                     | Body — Roboto                       | Уже подключён, поддерживает кириллицу, не раздувает бандл                                      |
| GSAP scroll reveal                       | Motion для секций + GSAP в hero     | Motion покрывает 90 % случаев, GSAP — только сцена заголовка; всё под `prefers-reduced-motion` |
| Паттерн FAQ/Documentation                | Product Demo + Features             | Лендинг показывает продукт, а не базу знаний                                                   |

## 3. Принципы

1. **Данные — моно, проза — sans.** Моноширинный шрифт несёт смысл: это код,
   байты, регистры, CRC.
2. **Один акцент.** Изумрудный только для CTA и статусов `OK`.
3. **Структура вместо украшений.** Тонкие бордеры, сетка, карточки. Без
   градиентов, glow и тяжёлых теней.
4. **Плотность по контексту.** Лендинг дышит, рабочая страница — компактная.
5. **Обе темы.** Семантические токены, никаких цветов «под light».
6. **Доступность по умолчанию.** Видимый фокус, контраст, labels, `role="alert"`.

## 4. Архитектура токенов

Три слоя:

```text
primitive  →  semantic  →  component
(палитра)     (роли)        (классы/переменные)
```

- **Primitive** — сырые значения палитры (emerald, slate, red).
- **Semantic** — роли: `background`, `foreground`, `card`, `primary`,
  `muted`, `border`, `ring`, `destructive`.
- **Component** — `--radius`, `--font-sans`, `--font-mono`, `--font-heading`
  и классы компонентов.

В коде используются только semantic-токены через Tailwind:
`bg-background`, `text-muted-foreground`, `border-border`, `text-primary`.

## 5. Цвета

### Primitive

| Токен         | OKLCH                        | Роль                               |
| ------------- | ---------------------------- | ---------------------------------- |
| `emerald-600` | `oklch(0.508 0.118 165.612)` | primary в light                    |
| `emerald-700` | `oklch(0.432 0.095 166.913)` | primary в dark                     |
| `emerald-400` | `oklch(0.696 0.17 162.48)`   | success в dark                     |
| `slate-950`   | `oklch(0.148 0.004 228.8)`   | foreground light / background dark |
| `slate-50`    | `oklch(0.987 0.002 197.1)`   | foreground dark                    |
| `slate-500`   | `oklch(0.56 0.021 213.5)`    | muted foreground light             |
| `red-600`     | `oklch(0.577 0.245 27.325)`  | destructive light                  |
| `red-400`     | `oklch(0.704 0.191 22.216)`  | destructive dark                   |

### Semantic

| Токен                  | Light                        | Dark                         |
| ---------------------- | ---------------------------- | ---------------------------- |
| `--background`         | `oklch(1 0 0)`               | `oklch(0.148 0.004 228.8)`   |
| `--foreground`         | `oklch(0.148 0.004 228.8)`   | `oklch(0.987 0.002 197.1)`   |
| `--card`               | `oklch(1 0 0)`               | `oklch(0.218 0.008 223.9)`   |
| `--card-foreground`    | `oklch(0.148 0.004 228.8)`   | `oklch(0.987 0.002 197.1)`   |
| `--primary`            | `oklch(0.508 0.118 165.612)` | `oklch(0.432 0.095 166.913)` |
| `--primary-foreground` | `oklch(0.979 0.021 166.113)` | `oklch(0.979 0.021 166.113)` |
| `--success`            | `oklch(0.508 0.118 165.612)` | `oklch(0.696 0.17 162.48)`   |
| `--success-foreground` | `oklch(0.262 0.051 172.552)` | `oklch(0.262 0.051 172.552)` |
| `--secondary`          | `oklch(0.967 0.001 286.375)` | `oklch(0.274 0.006 286.033)` |
| `--muted`              | `oklch(0.963 0.002 197.1)`   | `oklch(0.275 0.011 216.9)`   |
| `--muted-foreground`   | `oklch(0.56 0.021 213.5)`    | `oklch(0.723 0.014 214.4)`   |
| `--border`             | `oklch(0.925 0.005 214.3)`   | `oklch(1 0 0 / 10%)`         |
| `--input`              | `oklch(0.925 0.005 214.3)`   | `oklch(1 0 0 / 15%)`         |
| `--ring`               | `oklch(0.723 0.014 214.4)`   | `oklch(0.56 0.021 213.5)`    |
| `--destructive`        | `oklch(0.577 0.245 27.325)`  | `oklch(0.704 0.191 22.216)`  |

### Правила

- `primary` — CTA и активный режим.
- `success` — статусы `OK`, успешный self-test, галочки преимуществ.
- `destructive` — ошибки, `BAD`, `FAIL`.
- `muted` / `card` — панели и вторичные поверхности.
- Запрещено: изумрудные иконки-украшения, цветные фоны секций, произвольные
  hex-значения в компонентах.

## 6. Типографика

| Роль        | Шрифт                  | Классы                                                          | Размер (rem до масштаба) |
| ----------- | ---------------------- | --------------------------------------------------------------- | ------------------------ |
| Display     | JetBrains Mono 500     | `font-mono text-4xl sm:text-5xl lg:text-6xl`                    | 2.25 / 3 / 3.75          |
| H2          | JetBrains Mono 500     | `font-mono text-2xl sm:text-3xl`                                | 1.5 / 1.875              |
| Panel title | JetBrains Mono 500     | `font-mono text-[0.7rem]`                                       | 0.7                      |
| Micro label | JetBrains Mono 400/500 | `font-mono text-[0.6rem] uppercase`                             | 0.6                      |
| Table head  | JetBrains Mono 400     | `font-mono text-[0.6rem] uppercase`                             | 0.6                      |
| Body        | Roboto 400             | `text-sm` / `text-base`                                         | 0.875 / 1                |
| Data        | JetBrains Mono 400     | `font-mono text-xs`                                             | 0.75                     |
| Button      | JetBrains Mono 500     | база `Button`                                                   | 0.75                     |
| CTA         | JetBrains Mono 500     | `text-sm` + `h-10 px-5`                                         | 0.875                    |

- `html { font-size: 120% }` — эффективный размер = rem × 1.2.
- Дополнительный `letter-spacing`/`tracking-*` не используется: буквы не
  растягиваются ни в метках, ни в заголовках.
- Длинные абзацы — только Roboto.
- Hex — uppercase, байты через пробел: `01 03 00 00 00 02`.
- Единицы — с пробелом: `20 мА`, `5 В`, `250 Ом`.

## 7. Отступы, радиусы, тени

### Spacing

| Токен      | rem  | px (до масштаба) | Использование             |
| ---------- | ---- | ---------------- | ------------------------- |
| `space-1`  | 0.25 | 4                | Иконка ↔ текст            |
| `space-2`  | 0.5  | 8                | Инлайн-группы             |
| `space-3`  | 0.75 | 12               | Гэп внутри панели         |
| `space-4`  | 1    | 16               | Панели, карточки          |
| `space-5`  | 1.25 | 20               | Карточки лендинга         |
| `space-6`  | 1.5  | 24               | Крупные блоки             |
| `space-10` | 2.5  | 40               | Отступ до сетки фич       |
| `space-20` | 5    | 80               | Вертикаль секций лендинга |

### Radii

| Класс          | Значение | Где                     |
| -------------- | -------- | ----------------------- |
| `rounded-sm`   | 0.375rem | Ссылки, мелкие утилиты  |
| `rounded-md`   | 0.5rem   | Кнопки, поля, селект    |
| `rounded-lg`   | 0.625rem | Вложенные блоки, превью |
| `rounded-xl`   | 0.875rem | Карточки, ToolPanel     |
| `rounded-2xl`  | 1.125rem | Мокап окна              |
| `rounded-full` | 9999px   | Бейджи, pill-header     |

### Тени

- Карточки и панели — **без теней**, только `border`.
- Pill-header — `shadow-sm`.
- Мокап окна на лендинге — `shadow-xl shadow-foreground/5`.
- Другие тени не использовать.

## 8. Сетка и layout

| Область           | Правило                                                                  |
| ----------------- | ------------------------------------------------------------------------ |
| Лендинг           | `max-w-5xl`, `px-6`, секции `py-20`                                      |
| Hero              | `pt-32 pb-20`, контент по центру, сетка-фон 56 px                        |
| Bento             | `sm:grid-cols-2 lg:grid-cols-4`, `gap-4`, `auto-rows minmax(11rem,auto)` |
| Инструмент        | `max-w-3xl`, `p-6`                                                       |
| Вкладки (desktop) | вертикально, `w-44`, `gap-4`                                             |
| Вкладки (mobile)  | горизонтально, scrollable, над контентом                                 |
| Панели            | `p-4`, `gap-3`                                                           |

## 9. Компоненты

| Компонент    | Файл                                 | Спецификация                                                                    |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------------- |
| Button       | `components/ui/button.tsx`           | `font-mono`, `rounded-md`, варианты default/outline/ghost/secondary, focus-ring |
| Badge        | `components/ui/badge.tsx`            | `font-mono`, `rounded-full`, default/secondary/destructive                      |
| Input        | `components/ui/input.tsx`            | `font-mono`, `h-7`, `rounded-md`, focus-ring                                    |
| Textarea     | `components/ui/textarea.tsx`         | `font-mono`, `rounded-md`, `min-h-16`                                           |
| Tabs         | `components/ui/tabs.tsx`             | вертикаль/горизонталь, keepMounted на панелях                                   |
| ToolPanel    | `components/tool-panel.tsx`          | `rounded-xl border bg-card p-4`, индекс + моно-заголовок                        |
| Bento card   | `components/landing/features.tsx`    | `rounded-xl border bg-card p-5`, hover `border-foreground/20`                   |
| Pill-header  | `components/landing/hero.tsx`        | fixed, `rounded-full`, backdrop-blur                                            |
| Data table   | вкладки                              | `font-mono text-xs`, mono uppercase head, правые числа                          |
| Status badge | Badge                                | `OK` → success, `BAD/FAIL` → destructive                                        |
| AppPreview   | `components/landing/app-preview.tsx` | декоративный мокап, `aria-hidden`                                               |
| PcbVisual    | `components/landing/pcb-visual.tsx`  | декоративная 3D-плата, desktop-only, fallback PNG                               |
| PcbModel     | `components/landing/pcb-model.tsx`   | R3F canvas: GLB + meshopt, пауза вне экрана                                     |

### Анатомия ToolPanel

```text
┌ rounded-xl border bg-card p-4 ─────────────────────┐
│ 01  РАЗБОР КАДРА          ← mono, 0.6 / 0.7rem      │
│ [controls / textarea]                              │
│ [status badges]                                    │
│ [table]                                            │
└────────────────────────────────────────────────────┘
```

### Состояния

- hover — только цвет/граница, 150–250 мс;
- focus-visible — `ring-2 ring-ring`;
- disabled — `opacity-50`, без pointer events;
- ошибка — `text-destructive` + `role="alert"`.

### 3D-ассеты

- Основной источник: `resourse/Plate.stp` — STEP AP242 с цветами, 34.2 МБ;
  **не коммитить**.
- Резервный источник: `resourse/Plate.stl` — ASCII STL без цветов, 37 МБ.
- Пайплайн STEP: `occt-import-js` → GLB с материалами → `gltf-transform
optimize` (`--compress meshopt`, simplify 0.5, error 0.001, palette false).
- Результат: `public/models/pcb.glb` — 1.14 МБ, 75 678 треугольников,
  14 материалов.
- Цвета: компоненты — из STEP; бесцветные оболочки классифицируются как
  медь (`#b08d57`), шелкография (`#e5e7eb`) и графит (`#1f2937`).
  Маска платы — тёмно-зелёная из STEP.
- Fallback: `public/models/pcb-color.png` — 146 КБ, прозрачный фон.
- Рантайм: `three` + `@react-three/fiber`, один canvas, `dpr ≤ 1.5`,
  ACES tone mapping, пауза через `IntersectionObserver`, без теней и текстур.
- Показывать только на `≥ 1024 px`; на мобильном hero остаётся текстовым.
- `prefers-reduced-motion` или нет WebGL → статичный PNG.
- В `/tools` 3D не использовать.

## 10. Паттерны страниц

- `pages/landing.md` — hero, bento, футер.
- `pages/tools.md` — заголовок, вкладки, панели, формы, таблицы, share-link.
- `pages/feedback.md` — форма обратной связи, состояния, серверная отправка.

## 11. Контент

- Язык — русский, sentence case.
- Без восклицаний и маркетинговых превосходных степеней.
- Названия инструментов: Protobuf, CRC, Modbus RTU, Калькуляторы.
- Метаданные разделяются `·`: `4 модуля · локальный расчёт`.
- Числа и единицы: `20 мА`, `0x03`, `CRC-16/Modbus`, `0x01–0x06`.
- Статусы: `OK`, `BAD`, `FAIL` — всегда текстом, не только цветом.

## 12. Движение

Два уровня, оба обязаны уважать `prefers-reduced-motion`:

| Уровень | Инструмент             | Где                        | Параметры                                                |
| ------- | ---------------------- | -------------------------- | -------------------------------------------------------- |
| Микро   | CSS transitions        | кнопки, ссылки, карточки   | `color`/`border-color`/`opacity`, 150–250 мс             |
| Секции  | `motion/react`         | лендинг, reveal блоков     | `once`, `amount 0.3`, `y ≤ 16 px`, 300–500 мс            |
| Сцена   | `gsap` + `@gsap/react` | только текстовый блок hero | `SplitText` по строкам, `ScrollTrigger` параллакс ≤ 15 % |

Правила:

- `MotionConfig reducedMotion="user"` в корневом layout; GSAP — только внутри
  `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`.
- Серверная разметка не должна отдавать постоянный `opacity: 0` — контент
  виден без JS, анимация только улучшает появление.
- Не анимировать размеры, `height`, `width`, `top`; не блокировать CTA.
- Один reveal на секцию, без каскадов длиннее 3 элементов на мобильном.
- 3D-плата — единственная WebGL-сцена; GSAP её не трогает.
- В `/tools` анимаций входа нет: инструмент должен открываться мгновенно.

## 13. Доступность

- Контраст текста ≥ 4.5:1 в обеих темах.
- `focus-visible` на каждом интерактивном элементе.
- Видимые labels у полей; placeholder не заменяет label.
- Ошибки — `role="alert"`.
- Декоративные мокапы — `aria-hidden`.
- Порядок табуляции совпадает с визуальным.
- Иконки — lucide, без emoji.

## 14. Анти-паттерны

- ❌ Моноширинный шрифт для длинных абзацев.
- ❌ Изумруд для декоративных иконок и фонов.
- ❌ Градиенты, glow, blur-подсветки (кроме pill-header).
- ❌ Тени на карточках.
- ❌ Хардкод цветов и произвольные px.
- ❌ Одна тема «по умолчанию»; вторая «как получится».
- ❌ Ошибка, переданная только цветом.
- ❌ Emoji вместо иконок.

## 15. Чек-лист

- [ ] Использованы semantic-токены, нет hex в компонентах.
- [ ] Моно — только данные, метки, контролы.
- [ ] Изумруд — только CTA/OK.
- [ ] `rounded-md` у контролов, `rounded-xl` у карточек.
- [ ] `focus-visible` виден, контраст ≥ 4.5:1.
- [ ] Проверены light/dark, 375/768/1024/1440.
- [ ] Вкладки сохраняют состояние (`keepMounted`).
- [ ] `npm run lint`, `typecheck`, `build` чистые.

## 16. Изменения

| Дата       | Версия | Что                                                                                                 |
| ---------- | ------ | --------------------------------------------------------------------------------------------------- |
| 2026-11-10 | 1.0    | Первая версия: Terminal Precision + Bento, токены, компоненты, page-паттерны                        |
| 2026-11-14 | 1.1    | MVP-рамка курса: Motion + GSAP вместо «без scroll-reveal», страница `/feedback`, область применения |
