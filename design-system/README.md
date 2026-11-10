# Design System — Engineering Toolbox

Рабочая дизайн-система проекта. Иерархия правил:

1. `pages/<page>.md` — переопределения для конкретной страницы.
2. `MASTER.md` — глобальные токены, компоненты и правила.
3. `../../DESIGN.md` — краткий обзор направления для людей.

При расхождении приоритет у `MASTER.md` и page-файлов. `DESIGN.md` не должен
вводить новые визуальные правила — только ссылаться сюда.

## Состав

```text
design-system/
├── README.md            этот файл
├── MASTER.md            глобальная система
├── tokens.json          машиночитаемые токены
└── pages/
    ├── landing.md       лендинг `/`
    └── tools.md         комбайн `/tools`
```

## Как пользоваться

- Перед правкой страницы прочитать `MASTER.md` и её page-файл.
- Перед добавлением нового компонента проверить, нет ли готового паттерна в
  `MASTER.md` (ToolPanel, bento-карточка, статус-бейдж, таблица).
- Новые значения цветов/шрифтов/радиусов сначала добавлять в
  `engineering-toolbox/app/globals.css`, затем фиксировать в `tokens.json`
  и `MASTER.md`.
- Хардкод цветов и произвольные px в компонентах не добавлять.

## Источники

- Направление и рекомендации: скилл `ui-ux-pro-max` (`.opencode/skills/`),
  адаптированные под проект.
- Фактические токены: `engineering-toolbox/app/globals.css`.
- Шрифты и метаданные: `engineering-toolbox/app/layout.tsx`.
- Реализация компонентов: `engineering-toolbox/components/`.

## Проверка изменений

```powershell
cd engineering-toolbox
npm run lint
npm run typecheck
npm run build
```

Визуально: `/` и `/tools`, light и dark, 375 / 768 / 1024 / 1440 px,
клавиатурная навигация, `prefers-reduced-motion`.
