# SUMMARY — PROBE-02: SMD passive decoder

Статус: PR #31 открыт, правки по второму заходу AI-ревью внесены.

## Изменения

- `lib/smd.ts` — EIA-96, 3/4-значные резисторы, R/K/M, поворот на 180°,
  3/4-значные конденсаторы, `parseResistanceInput`, `encodeResistorValue`,
  `nearestE96`.
- `components/tabs/smd-tab.tsx` — компонент `SmdMarking` (без ToolPanel-обёрток).
- `components/tabs/calc-tab.tsx` — `ToolPanel 06 / SMD-маркировка` внутри
  вкладки «Калькуляторы»; отдельной вкладки нет.
- `tests/unit/smd.test.mjs` — 42 теста (всего unit: 118).
- `tests/ui/smd.py` — UI-сценарий; `tests/ui/run_all.py` обновлён.
- `tests/ui/a11y.py` — локальный fallback `axe-core`, добавлен в `public pages`
  через `/tools?tab=calc`; исправлен контраст error-баннеров в library/maps.
- `tests/ui/input_rules.py` — актуальный порядок вкладок (добавлен «ОУ»).
- README — строка про SMD-маркировку в возможностях «Калькуляторов».
- `docs/smd-marking/CONTRACT.md`, `docs/research/PROBLEM-RESEARCH.md`.

## Решения

- Отдельная вкладка `smd` удалена по просьбе владельца: декодер живёт на
  странице с резисторами (вкладка «Калькуляторы»).
- Коды SOT-23/предохранителей не декодируются; для них нужен справочник.
- Все трактовки показываются списком; низкая уверенность помечается текстом.
