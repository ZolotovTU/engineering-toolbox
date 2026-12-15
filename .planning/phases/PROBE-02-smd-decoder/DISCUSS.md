# DISCUSS — PROBE-02: SMD passive decoder

Дата: 2026-12-15

## Проблема

Инженеры и ремонтники расшифровывают маркировку SMD-резисторов и конденсаторов
вручную. Подтверждённые случаи (2020–2026):
[SE 502473](https://electronics.stackexchange.com/questions/502473/smd-resistor-code-iee)
(`IEE` — перевёрнутый `331`),
[SE 637362](https://electronics.stackexchange.com/questions/637362/is-there-a-way-to-know-if-youre-reading-a-4-digit-smd-resistor-code-upside-down)
(`1201` vs `1021`),
[SE 662976](https://electronics.stackexchange.com/questions/662976/weird-resistor-code)
(`0EE` — перевёрнутый `330`),
[SE 672409](https://electronics.stackexchange.com/questions/672409/4-digit-capacitor-code)
(`1135` — дата-код),
[SE 710777](https://electronics.stackexchange.com/questions/710777/strange-resistor-in-battery-charger)
(`30Y` = 2 Ω). Полный разбор — `docs/research/PROBLEM-RESEARCH.md`.

## Решение

- Не-AI декодер пассивной SMD-маркировки: EIA-96, 3/4-значные коды, R/K/M,
  перевёрнутые кандидаты, 3/4-значные конденсаторы, обратный поиск.
- Встроить в существующую вкладку «Калькуляторы» (рядом с цветовой
  маркировкой резисторов), **не добавлять отдельную вкладку**.
- SOT-23, диоды, транзисторы, предохранители (например `A00J`, `104H`) —
  не декодировать: только справочник с источниками (backlog).

## Критерии приёмки

См. `docs/smd-marking/CONTRACT.md`. Все трактовки показываются списком;
ошибки — `role="alert"`; 375 px; обе темы; без AI и сети.
