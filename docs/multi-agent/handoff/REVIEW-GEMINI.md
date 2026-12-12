# REVIEW-GEMINI — попытка локального жюри

Дата: 2026-12-12. Модель: `google/gemini-2.5-flash-lite` (агент
`reviewer-gemini`), read-only.

## Что произошло

Сделано четыре попытки прогнать жюри на code-only diff
(`lib/opamp.ts`, `components/tabs/opamp-tab.tsx`,
`components/opamp-schemas.tsx`, `components/tool-hub.tsx`,
`app/tools/page.tsx`):

1. Ревьюер искал `pr.diff` в `opamp-ui`, файлы лежали в `opamp-calc`.
2. Абсолютные пути — отказ доступа.
3. Файлы в корне `opamp-calc` — снова отказ.
4. Файлы в корне `opamp-ui` (рабочий каталог ревьюера) — модель прочитала
   diff, но выдала невалидный отчёт.

## Почему отчёт невалиден

- Нет обязательной последней строки `VERDICT: APPROVE|REQUEST_CHANGES`;
  вместо неё просто `REQUEST_CHANGES`.
- Findings ссылаются на код, которого нет:
  - «нет импортов `Input`, `ToolPanel`, `calculateOpamp`» — они есть в
    `components/tabs/opamp-tab.tsx`, строки 3–11;
  - «компоненты создаются внутри рендера» — `Ground`, `OpampBody`,
    `Resistor`, `Capacitor` объявлены на уровне модуля;
  - «нет `TabsContent` для `opamp`» — он есть в `tool-hub.tsx`.
- Требования, которые противоречат контракту:
  - `vout` и `dcGain` — вне объёма (`INTEGRATION.md`, решения №1–2);
  - `vin` не обязателен: вкладка считает коэффициенты, а не абсолютный выход;
  - `rF` у интегратора опционален и не валидируется при отсутствии.
- Confidence указан как `2` (вне шкалы), часть findings помечена как
  «ошибка», но с текстом «Нет, всё корректно».

Вывод: локальный Gemini-прогон **не является** приёмкой. Реальный гейт
модуля 6 — CI `review.yml` (GLM-5.3 Flash + Claude Haiku 5.5) на PR, плюс
локальные `npm run check`, coverage, pytest и Playwright 40/40.

## Что проверено вручную вместо этого

- Формулы совпадают с контрактом и источниками (`OPAMP-SOURCES.md`).
- Ошибки валидации — `{ok:false, error}` с именем поля; `NaN`/`Infinity`
  не возвращаются.
- UI-сценарий 40/40, включая отрицательный `Vol`, 375 px и обе темы.
- `npm run check`, coverage 95.56/86.04, pytest 200 passed.

## Открытый вопрос

Если нужен именно Gemini-вердикт, нужен агент с другим доступом к файлам
(или передача diff прямо в промпт). Текущий `reviewer-gemini` read-only и
видит только `pr.diff`/`stat.txt`; на этой машине модель не смогла ими
воспользоваться.
