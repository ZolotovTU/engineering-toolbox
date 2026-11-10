# Page Spec — Tools `/tools`

**Файлы:** `app/tools/page.tsx`, `components/tool-hub.tsx`,
`components/tool-panel.tsx`, `components/tabs/*`
**Density:** 8/10 · **Variance:** 2/10 · **Motion:** 1/10
**Цель:** быстрый доступ к четырём инструментам без потери введённых данных.

## 1. Принципы страницы

- Плотная рабочая раскладка, минимум декора.
- Данные всегда моноширинные.
- Состояние вкладок сохраняется (`keepMounted`).
- Ошибки видны рядом с полем и объявляются скринридером.

## 2. Каркас

```text
main.max-w-3xl.p-6
├── Ссылка «На главную» (mono xs)
├── Заголовок + подзаголовок + статус-чип
└── ToolHub
    ├── TabsList (desktop: слева, mobile: сверху)
    └── TabsContent ×4 (keepMounted)
        └── ToolPanel ×1–2
```

### Заголовок

- Back-link: `font-mono text-xs`, `ArrowLeft`, focus-ring.
- H1: `font-mono text-lg font-medium tracking-tight`.
- Подзаголовок: `4 модуля · локальный расчёт`, моно 0.65 rem, muted.
- Статус-чип: `rounded-full border px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.16em]`,
  зелёная точка `bg-success`, текст `local · no server`.
- На мобильном чип переносится под заголовок, если не хватает ширины.

## 3. Вкладки

| Ширина | Ориентация | Классы |
|---|---|---|
| ≥ 768 px | вертикальная | `w-44 shrink-0`, `gap-4`, `items-start` |
| < 768 px | горизонтальная | `w-full overflow-x-auto`, над контентом |

- Переключение ориентации — через `useSyncExternalStore` + `matchMedia`,
  без hydration mismatch.
- Меню: `font-mono`, подписи Protobuf / CRC / Modbus RTU / Калькуляторы.
- `TabsList` имеет `aria-label="Инструменты"`.
- Все панели `keepMounted`, ввод не теряется.

## 4. ToolPanel

Единый каркас секции:

```tsx
<ToolPanel index="01" title="Разбор кадра">…</ToolPanel>
```

- `rounded-xl border bg-card p-4`, `flex flex-col gap-3`.
- Шапка: номер `01` + заголовок, оба моно (0.6 / 0.7 rem).
- Внутри — контролы, статусы, таблицы.
- Не вкладывать панель в панель.

### Состав по вкладкам

| Вкладка | Панели |
|---|---|
| Protobuf | `01 / Wire decoder` |
| CRC | `01 / Входные данные`, `02 / Контрольные суммы` |
| Modbus RTU | `01 / Разбор кадра`, `02 / Кодировщик запроса` |
| Калькуляторы | `01 / Калькуляторы` |

## 5. Формы

- Подпись всегда над полем: `font-mono text-[0.65rem] text-muted-foreground`.
- Поля: `Input` / `Textarea` с моно-базой.
- Hex-поля — `spellCheck={false}`, uppercase-байты через пробел.
- Select — моно, `h-8`, focus-ring.
- Ошибка: `<p role="alert" className="text-destructive text-xs">`.
- Кнопки режимов (`hex` / `ASCII`) — `size="xs"`; активная — `default`,
  неактивная — `outline`.

## 6. Таблицы

- `font-mono text-xs`, `border-collapse`.
- Шапка: `text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground`.
- Разделители: `border-border/30…60`.
- Алгоритмы — слева, значения BE/LE — справа.
- Служебные действия — `Button size="xs" variant="ghost"`.
- Широкие таблицы — в `overflow-x-auto`.

## 7. Статусы

| Статус | Компонент | Цвет |
|---|---|---|
| `CRC: OK` | Badge default | success |
| `CRC: BAD` | Badge destructive | destructive |
| Тип кадра | Badge secondary | neutral |
| `self-test: OK` | Badge default | success |
| `self-test: FAIL` | Badge destructive | destructive |

Смысл всегда дублируется текстом, не только цветом.

## 8. Поведение

- Ввод пересчитывает результат мгновенно (client-side).
- Копирование показывает «✓ скопировано» на 1.2 с.
- Ошибки парсинга не крашат интерфейс, показываются текстом.
- Переключение вкладок не сбрасывает поля.

## 9. Адаптив

| Ширина | Поведение |
|---|---|
| 375 | горизонтальное меню с прокруткой, панели на всю ширину, таблицы скроллятся |
| 768 | вертикальное меню 11 rem, контент справа |
| 1024+ | та же раскладка, больше воздуха |

## 10. Доступность

- `focus-visible:ring-2` на всех контролах.
- Подписи связаны с полями через `<label>`.
- Ошибки — `role="alert"`.
- Таблицы имеют шапку; числа выровнены вправо.
- Клавиатура: вкладки — стрелки, поля — Tab, кнопки — Enter/Space.

## 11. Чек-лист

- [ ] Все секции обёрнуты в `ToolPanel` с номером.
- [ ] Данные и подписи — моно, описания — sans.
- [ ] `primary` только у CTA, `success` — у `OK`.
- [ ] Ошибки с `role="alert"`.
- [ ] На < 768 px вкладки горизонтальные и скроллятся.
- [ ] `keepMounted` сохраняет ввод.
- [ ] `lint` / `typecheck` / `build` чистые.
