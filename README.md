# Инженерный комбайн

Локальный веб-инструмент для embedded-разработчиков и электронщиков:
protobuf wire decoder, CRC/контрольные суммы, разбор и сборка кадров Modbus RTU,
электронные калькуляторы. Плюс лендинг и форма обратной связи — MVP по
программе курса UX/UI.

**Стек:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4,
shadcn/ui (Base UI, `base-mira`), Motion, GSAP, three + `@react-three/fiber`.

## Возможности

| Маршрут | Что делает |
|---|---|
| `/` | Лендинг: hero с 3D-платой → инструменты → доверие → цены/FAQ → заявка |
| `/tools` | Комбайн: 4 вкладки, share-link, состояние в `localStorage` |
| `/feedback` | Форма обратной связи (баг / идея / вопрос) с серверной отправкой |
| `/veil-preview` | Исходный блок Tailark Veil — референс, в продукт не входит |

- **Protobuf:** wire types 0/1/2/5, legacy-группы, 64-битные значения через
  `BigInt`, ошибки со смещением.
- **CRC:** 9 алгоритмов (CRC-16/Modbus, ARC, CCITT-FALSE, XMODEM, CRC-32, sum8,
  sum16, xor8, LRC), вывод LE/BE, self-test по эталонным векторам.
- **Modbus RTU:** парсер кадров 0x01–0x06 с проверкой CRC, кодировщик запросов.
- **Калькуляторы:** закон Ома, делитель напряжения, резистор для LED (+E24),
  RC-фильтр, цветовая маркировка 4/5 полос.
- **Share-link:** `?tab=crc&input=…` восстанавливает вкладку и ввод; кнопка
  «поделиться» копирует ссылку.

## Команды

Все команды выполняются из этой папки:

```bash
npm run dev        # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm run format     # prettier для **/*.{ts,tsx}
```

Пересборка 3D-модели (нужен исходник `resourse/Plate.stp`, в git не хранится):

```bash
npm run model:pcb      # STEP → оптимизированный GLB
npm run model:pcb:stl  # резервный путь из STL
```

## Переменные окружения

Форма `/feedback` отправляет сообщения в Telegram Bot API. Скопируйте
`.env.example` в `.env.local` и заполните:

```dotenv
TELEGRAM_BOT_TOKEN=   # токен бота от @BotFather
TELEGRAM_CHAT_ID=     # id чата/канала, куда приходят заявки
# TELEGRAM_API_BASE=  # опционально: свой прокси к Bot API
```

Без переменных приложение работает, форма отвечает 503 с понятным текстом.
Токен используется только в `app/api/feedback/route.ts` и никогда не попадает
в клиентский бандл. В репозиторий `.env.local` не коммитится.

## Деплой

Репозиторий: <https://gitlab.com/ztu-group924042/engineering-toolbox>.
Production: <https://engineering-toolbox-livid.vercel.app>. Vercel: проект
`engineering-toolbox` (team ZTU_team), root directory `./` — в этом репозитории
корень и есть приложение.

**Важно:** адреса вида `engineering-toolbox-<hash>-ztu-team.vercel.app` —
immutable deployment URL; после передеплоя они отдают `DEPLOYMENT_NOT_FOUND`.
Публичная ссылка — только production-алиас `engineering-toolbox-mu.vercel.app`.

### Vercel (основной)

1. Импорт GitLab-репозитория: `vercel.com/new` → «Continue with GitLab» →
   проект `engineering-toolbox` → root directory `engineering-toolbox`.
2. Environment Variables: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
3. Deploy. Дальше каждая ветка и merge request получают preview, `main` —
   production.
4. **Settings → Deployment Protection → Vercel Authentication = Disabled**,
   иначе публичная ссылка просит логин Vercel.

CLI-вариант:

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

### TimeWeb Cloud (резерв для РФ)

App Platform → приложение из GitHub → Node.js, команда сборки `npm run build`,
запуск `npm start`, те же переменные окружения. Next.js работает как SSR.

## Проверки перед сдачей

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `/`, `/tools`, `/feedback` в light и dark; 375 / 768 / 1024 / 1440 px.
- `prefers-reduced-motion`: контент виден сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.

## Документация проекта

- `../TZ.md` — требования и чек-лист приёмки.
- `../PLAN.md` — этапы работ.
- `../DESIGN.md` — обзор дизайн-системы.
- `design-system/MASTER.md`, `design-system/pages/*` — контракт по токенам,
  страницам и состояниям.
- `../MEMORY.md` — решения, проверенные факты, известные ограничения.
