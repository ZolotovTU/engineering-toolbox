# Тесты PROBE

## CI

GitHub Actions `ci.yml` — обязательный гейт:

- `node`: lint, typecheck, unit + coverage, build;
- `python`: ruff + pytest + coverage (порог 80% для `main`/`deps`/`llm`);
- `e2e`: Playwright, offline-сценарии (tools/share-link и feedback);
- `security`: gitleaks, pip-audit, npm audit, semgrep;
- `tests-guard`: PR не должен удалять/ослаблять тесты;
- `ci-gate`: единая required-проверка branch protection.

Live-сценарий проверки схем требует Supabase-пользователя и запускается вручную
или post-deploy: `python scripts/run_live_e2e.py` (см. `docs/RUNBOOK.md`).
GitLab остаётся зеркалом; пайплайны там не запускаются.

## Unit (без браузера)

```bash
npm run test:unit
npm run test:unit:coverage
```

- `unit/calc.test.mjs` — расчёты и эталонные значения из `TZ.md`;
- `unit/protobuf.test.mjs` — векторы V1–V4, группы, ошибки со смещением;
- `unit/crc.test.mjs`, `modbus.test.mjs` — CRC/Modbus векторы и битые кадры;
- `unit/calc-error.test.mjs` — нули, NaN, некорректные полосы;
- `unit/hex.test.mjs`, `si.test.mjs`, `units.test.mjs` — парсинг и границы;
- `unit/protobuf-boundaries.test.mjs` — обрывы, wire type 6/7, UTF-8.

Тесты используют `node:test`; TS импортируется напрямую (`node` 24 с type
stripping), а `tests/unit/register.mjs` добавляет `.ts` к относительным
импортам.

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
