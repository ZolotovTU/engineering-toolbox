# Тесты PROBE

## CI

GitLab требует верификации личности для запуска пайплайнов, а РФ не входит в
список поддерживаемых стран. Поэтому `.gitlab-ci.yml` из репозитория убран,
гейт качества — `npm run check` локально + сборка Vercel на каждый push.

## Unit (без браузера)

```bash
npm run test:unit
```

- `unit/calc.test.mjs` — расчёты и эталонные значения из `TZ.md`;
- `unit/protobuf.test.mjs` — векторы V1–V4, группы, ошибки со смещением.

Оба скрипта импортируют TS напрямую (`node` 22+ с type stripping) и
возвращают код 1 при любом провале.

## UI (Playwright, Python)

Нужен запущенный dev-сервер и Playwright:

```bash
npm run dev                       # отдельный терминал
pip install playwright
playwright install chromium
python tests/ui/run_all.py
```

Проверки: вкладки, share-link, persist, калькуляторы, единицы, правила ввода,
лендинг, форма, motion/reduced-motion/no-JS, списки и a11y (axe-core).

Скриншоты складываются в `tests/ui/artifacts/` (в git не попадают).

## Production

```bash
python tests/ui/production.py https://engineering-toolbox-livid.vercel.app --anycast
```

`--anycast` пинит хост на `76.76.21.21` — обход блокировки новых edge-IP Vercel
из некоторых сетей.

## PWA

Сервис-воркер регистрируется только в production-сборке:

```bash
npm run build && npx next start -p 3003
python tests/ui/pwa.py     # ждёт SW, затем проверяет offline-перезагрузку
```
