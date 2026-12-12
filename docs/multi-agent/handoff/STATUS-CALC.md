# STATUS-CALC — вкладка «ОУ» (`calc-opamp`)

Дата: 2026-12-12. Контракт: `docs/multi-agent/handoff/OPAMP-CONTRACT.md`
(уточнялся оркестратором, см. `INTEGRATION.md`). Тесты QA:
`tests/unit/opamp.test.mjs` (не менялись).

## 0. Важно: фактический worktree

Бриф выдавал worktree `...\.worktrees\opamp-calc`, branch `feat/opamp-calc`.
В ходе сессии окружение принудительно переключило рабочий каталог на
`...\.worktrees\opamp-ui` (branch `feat/opamp-ui`), а доступ к `opamp-calc`
закрылся (`Permission denied: external_directory`). Поэтому файлы созданы в
`opamp-ui`. Оркестратор перенёс их в `opamp-calc`; содержимое `lib/opamp.ts`
от worktree не зависит.

## 1. Записанные файлы

| Файл | Что содержит |
| --- | --- |
| `lib/opamp.ts` | Чистая реализация `calculateOpamp` и типы §2 контракта; 6 схем; валидация до вычислений; защита от `NaN`/`Infinity`; без DOM/`window`/сети/`Date`. |
| `docs/multi-agent/handoff/OPAMP-SOURCES.md` | Источники вида формул (Sedra & Smith; TI «Op Amps For Everyone» SLOD006B; HyperPhysics; MIT OCW 6.002) и таблица соответствия. |
| `docs/multi-agent/handoff/STATUS-CALC.md` | Этот отчёт. |

Не тронуты: `tests/`, `components/`, `app/`, `tool-hub.tsx`, контракт,
`package.json`, `.env`. Коммитов и пушей нет; зависимости не добавлялись;
сеть не использовалась (URL в `OPAMP-SOURCES.md` только цитируются).

## 2. Команды и результаты

### 2.1. `npm run test:unit` — зелёный

```text
ℹ tests 70
ℹ suites 7
ℹ pass 70
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 658.1897
```

Все 29 тестов `tests/unit/opamp.test.mjs` прошли, включая V1–V14 и границы.
Остальные наборы (`calc`, `crc`, `modbus`, `hex`, `protobuf`, `si`, `units`)
тоже зелёные. Тесты и контракт не противоречат друг другу.

### 2.2. `npm run typecheck` — красный из-за чужих файлов Front

```text
components/tool-hub.tsx(15,26): error TS2307: Cannot find module '@/components/tabs/opamp-tab' or its corresponding type declarations.
components/tool-hub.tsx(52,31): error TS2304: Cannot find name 'useState'.
components/tool-hub.tsx(54,20): error TS2304: Cannot find name 'useSyncExternalStore'.
components/tool-hub.tsx(78,10): error TS2304: Cannot find name 'Button'.
components/tool-hub.tsx(80,11): error TS2304: Cannot find name 'Button'.
Exit code: 1
```

Это незавершённая работа `front-opamp` в том же worktree (`opamp-ui`).
По границам §6 контракта `components/` правит только `front-opamp`, поэтому
`calc-opamp` эти ошибки не исправлял. `tsc` не выдал ни одного
диагностического сообщения по `lib/opamp.ts`.

Typecheck станет зелёным после завершения Front; повторный запуск в конце
сессии дал тот же результат.

## 3. Что реализовано

- Типы `OpampCircuitId`, `OpampInput`, `OpampResult`, `OpampOutcome` и
  `calculateOpamp` — точно по §2; `vout` и `dcGain` не добавлялись
  (`INTEGRATION.md`, решения №1–2).
- Проверки до вычислений: неизвестная схема; `rIn`/`rF`/`c`/`gbw`/`aOpen`
  конечны и `> 0`; `tolerance` конечен и лежит в `(0, 1)`; напряжения конечны;
  для Шмитта `vOH > vOL`; обязательные для схемы поля заданы. Тексты ошибок —
  на русском, с именем поля; `NaN`/`Infinity` в ответ не попадают.
- Формулы §3: `K`, `gainDb`, `β`, `noiseGain`, `T`, `realGain`, `bandwidth`,
  `cornerFrequency`, пороги Шмитта, `cmrrDb`-оценка. `realGain` считается
  только там, где есть линейный `gain` (инвертирующий, неинвертирующий,
  повторитель, дифференциальный).
- Финальная проверка всех чисел результата на конечность: при переполнении
  промежуточной арифметики возвращается `{ ok: false, error }`, а не
  `Infinity`/`NaN`.
- `warnings` всегда массив; содержательно: пометка «оценка» для `cmrrDb` и
  пометка практического интегратора при заданном `rF`.

## 4. Отклонения и уточнения

1. **Worktree/branch:** работа выполнена в `opamp-ui`, не в `opamp-calc`
   (причина — принудительная смена окружения, §0). Оркестратор перенёс файлы.
2. **`npm run typecheck` не зелёный** из-за незавершённого `tool-hub.tsx`
   (`front-opamp`), а не из-за `lib/opamp.ts`.
3. **Отсутствующие обязательные поля.** Контракт не описывает это поведение
   (открытый вопрос №4 в `STATUS-QA.md`). Выбрано безопасное: для схемы
   требуется свой минимум (`rIn`/`rF`; для интегратора `rIn`/`c`; для Шмитта
   ещё `vOH`/`vOL`), иначе `ok: false` с русским текстом.
4. **Тексты `warnings`** контрактом не зафиксированы; выбраны короткие
   русские пометки, числа не затрагивают.
5. **Шмитт + `aOpen`:** по §3 общая величина `T = aOpen·β` вычисляется
   (`loopGain`), но `realGain` не строится, т.к. `gain` для Шмитта не
   задаётся.

## 5. Открытые вопросы

- `front-opamp`: завершить импорты `useState`, `useSyncExternalStore`,
  `Button` и создать `components/tabs/opamp-tab.tsx`, после чего
  `npm run typecheck` должен стать зелёным.
- Противоречий «тест ↔ контракт» нет; контракт не менялся.
