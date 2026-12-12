# STATUS-QA — вкладка «ОУ» (qa-opamp)

Дата: 2026-12-12. Worktree: `C:\GitLocal\OtherProject\Test_proto\.worktrees\opamp-qa`,
branch `feat/opamp-qa` (по брифу/оркестратору; `git rev-parse`/`git branch` в QA-сессии
заблокированы — shell разрешает только `npm run test:unit`. Косвенное подтверждение:
`.git` — gitfile, указывающий на `engineering-toolbox/.git/worktrees/opamp-qa`).

Контракт: `docs/multi-agent/handoff/OPAMP-CONTRACT.md` (единственный источник
правды; уточнялся оркестратором, см. `INTEGRATION.md`). Файлы `lib/`, `components/`, `app/` не тронуты; коммитов и пушей нет;
сеть и `.env` не использовались; `lib/opamp.ts` не создавался.

## 1. Записанные файлы

| Файл | Что содержит |
| --- | --- |
| `tests/unit/opamp.test.mjs` | 29 тестов (`node:test` + `node:assert/strict`, импорт `../../lib/opamp.ts` через существующий `tests/unit/register.mjs`), сгруппированы по схемам (`describe` per circuit). Покрыты все 14 векторов §4 (V1–V14) + границы: ≥2 вектора на каждую из 6 схем, нули, отрицательные номиналы, NaN/Infinity в `rIn`/`rF`/`c`/`gbw`/`aOpen`/`tolerance`, отсутствие `gbw`/`aOpen` → `bandwidth`/`loopGain`/`realGain` не считаются, `vOH = vOL`, `tolerance` вне `(0,1)`. Хелперы: `close()` (сравнение с относительным допуском, §4: 4 значащих цифры), `assertAllFinite()` (рекурсивный запрет NaN/Infinity во всём ответе), `assertError()` (`ok:false` + непустой русский текст ошибки без `NaN`/`Infinity` + имя поля где требуется), `okResult()` (`ok:true` + массив `warnings` + конечные числа). |
| `tests/ui/opamp.py` | 40 проверок (Playwright sync, стиль `tests/ui/tools.py`): `/tools?tab=opamp` → вкладка «ОУ» активна; переключение всех 6 схем; расчёты V1 (K=−10, β=0.0909), V4 (K=10), V5 (K=1, панель «Расчёт обратной связи»), V6 (K=10), V8 (fc≈159 Гц), V9 (vth=0.5, vtl=−0.5, гистерезис=1); состояние ошибки `Rin=0` → `role="alert"`, имя поля в тексте, никаких `NaN`; 375 px (нет горизонтального скролла, переключение работает); light/dark (класс `dark`, результат рендерится в обеих темах); отсутствие ошибок консоли. Скрипт не падает при отсутствующем UI — каждый шаг даёт FAIL и exit code 1. |
| `docs/multi-agent/handoff/STATUS-QA.md` | Этот файл. |

Примечание: `opamp.py` намеренно НЕ добавлен в `SCRIPTS` в `tests/ui/run_all.py` —
этот файл вне границ прав QA (§6 контракта). Оркестратор может добавить его после
реализации фронта.

## 2. Команды и фактический/ожидаемый результат

### 2.1. `npm run test:unit` (из корня worktree; = `node --import ./tests/unit/register.mjs --test`)

Запущена в QA-сессии (единственная разрешённая команда), Node v24.20.0, фактический итог:

```
ℹ tests 48
ℹ pass 47
ℹ fail 1
ℹ duration_ms 579.1332
Exit code: 1
```

Единственный падающий файл — `tests\unit\opamp.test.mjs`:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module
'C:\GitLocal\OtherProject\Test_proto\.worktrees\opamp-qa\lib\opamp.ts'
imported from '...\tests\unit\opamp.test.mjs'
✖ tests\unit\opamp.test.mjs (306.619ms)
```

Остальные 47 тестов (calc, crc, modbus, hex, protobuf, si, units, calc-error) — зелёные.

**Почему это ожидаемо:** `lib/opamp.ts` ещё не существует — это зона ответственности
`calc-opamp` (§6 контракта); в `lib/` сейчас только `api, calc, crc, hex, modbus,
protobuf, si, supabase, units, utils`. Падение происходит на уровне импорта
(ожидаемый красный TDD-стейт: тесты написаны до реализации), а не из-за синтаксиса
или логики: файл следует тому же стилю импорта, что `tests/unit/calc-error.test.mjs`.
После появления `lib/opamp.ts` с экспортом `calculateOpamp` файл скомпилируется и
начнёт исполнять 29 тестов; они станут зелёными только при соответствии реализации §2–§4.

### 2.2. `python tests/ui/opamp.py` (нужен запущенный `npm run dev` на :3000)

Не запускалась: в QA-сессии нет dev-сервера, и из команд разрешена только
`npm run test:unit`.

**Ожидаемый результат:** все 40 проверок FAIL, exit code 1. **Почему:** UI не
реализован — в `components/tool-hub.tsx` `TABS` содержит только
`calc/protobuf/crc/modbus` (вкладки «ОУ» нет, `?tab=opamp` ни на что не переключается),
`components/tabs/opamp-tab.tsx` не существует. Это зона `front-opamp` (§5–§6).
Скрипт спроектирован так, чтобы не падать с трейсбеком: все локаторы пустые,
каждая проверка печатает FAIL.

## 3. Векторы §4 → тесты

| Вектор | Тест в `opamp.test.mjs` | Ожидание |
| --- | --- | --- |
| V1 | `inverting › V1` | K=−10, gainDb=20, β=0.0909, noiseGain=11 |
| V2 | `inverting › V2` | bandwidth≈90909 Гц (90.91 кГц) |
| V3 | `inverting › V3` | loopGain≈9091, realGain≈−9.999 |
| V4 | `non-inverting › V4` | K=10, β=0.1, noiseGain=10 |
| V5 | `buffer › V5` | K=1, β=1, noiseGain=1 |
| V6 | `difference › V6` | gain=10 (см. решение №1 ниже) |
| V7 | `difference › V7` | cmrrDb≈27.96 (20·log10 25) |
| V8 | `integrator › V8` | cornerFrequency≈159.15 Гц, gain не задаётся |
| V9 | `schmitt › V9` | β=0.1, vth=0.5, vtl=−0.5, hysteresis=1, gain не задаётся |
| V10 | `invalid input › V10` | ok:false, в error есть «rIn» |
| V11 | `invalid input › V11` | ok:false, без NaN в ответе |
| V12 | `invalid input › V12` | ok:false при vOH≤vOL (включая vOH=vOL) |
| V13 | `invalid input › V13` | ok:false при tolerance 0 / 1 / 1.5 / −0.5 |
| V14 | `invalid input › V14` | ok:true, все числа конечны (rIn=1e12, rF=100e3, K=−1e-7) |

Дополнительные (сверх таблицы, из формул контракта): второй вектор для non-inverting
(K=2), buffer (bandwidth=gbw при noiseGain=1), integrator с `rF` (fc=1/(2π·Rf·C)),
schmitt с vRef=2.5/vOH=12/vOL=0; группы границ (нули, отрицательные, NaN, Infinity,
отсутствие gbw/aOpen).

## 4. Решения оркестратора (зафиксированы, контракт не меняется)

1. **V6:** поля `vout` в контракте нет и не будет — проверяется только `gain = 10`;
   выходное напряжение вне объёма. Тест и комментарий в `opamp.test.mjs` соответствуют.
2. **Integrator `K_dc`:** вне объёма; поле `dcGain` не требуется и не проверяется
   (проверяется только `cornerFrequency`).
3. **V14:** используется `rF = 100e3`; проверяются `ok:true` и конечность чисел
   (K = −1e-7).
4. **V12:** полный валидный набор входов (`rIn`, `rF`, `vRef` + нарушенные `vOH`/`vOL`)
   — подтверждён как правильный.

## 5. Открытые вопросы (к оркестратору / front-opamp / calc-opamp)

1. **Место `STATUS-QA.md`:** бриф указывает `docs/multi-agent/handoff/STATUS-QA.md`,
   §6 контракта — просто `STATUS-QA.md`. Выполнен бриф (файл в `docs/multi-agent/handoff/`).
2. **Согласование UI с фронтом** (условия зафиксированы в docstring `tests/ui/opamp.py`;
   контракт §5 их не определяет):
   - переключатель схем: кнопки (предпочтительно, как режимы в `calc-tab.tsx`),
     radio или Base UI Select с подписью «Схема» — тест поддерживает все три;
   - подписи схем — по таблице §1 («Инвертирующий», …, «Компаратор с гистерезисом»);
   - подписи полей — id из контракта: `Rin`/`Rg`/`R1`, `Rf`/`R2`, `C`, `Vin`, `V1`,
     `V2`, `Vref`, `Voh`, `Vol` (тест ищет по label, регистронезависимо);
   - ввод — числа в базовых единицах без суффиксов; если фронт выберет
     `UnitField` с единицами, дефолт должен быть базовым (иначе `C=0.0000001` Ф
     интерпретируется как нФ и вектор V8 даст неверный fc);
   - поле `Vol` обязано допускать «-» (V9: vOL=−5 В). `sanitizeDecimal` вырезает
     минус — для voltages-полей Шмитта он неприменим, иначе V9 невозможно ввести;
   - формат результата — конвенция `formatSIUnit` (≤3 значащих цифр: «-10»,
     «0.0909», «159 Гц»); регулярные выражения теста это допускают.
3. **Состояние выбранной схемы по умолчанию** (`inverting`, §5): §5 не определяет,
   как состояние выбора доступно скринридеру (`aria-pressed`/`data-state`). UI-тест
   проверяет наличие и переключение 6 схем, но не «дефолт-состояние». Если фронт
   выставит `aria-pressed`/`data-state="active"`, QA добавит проверку.
4. **Поведение при отсутствующих обязательных полях** не определено контрактом:
   все поля `OpampInput` опциональны по типу; для schmitt без `vOH`/`vOL`,
   integrator без `rIn`/`c`, difference без `v1`/`v2` контракт не говорит, ошибка это
   или частичный расчёт. Юнит-тесты проверяют только явно некорректные значения
   (0 / <0 / NaN / Infinity / выход за границы), как предписывают §2 и таблица §4.
   Не выдумывать.
5. **Неизвестный `circuit` (runtime):** TS-union не ограничивает JS-вызовов;
   поведение для неизвестного id не описано — тест не составлялся.

## 6. Критерии готовности (для сведения)

- `npm run test:unit` зелёный после реализации `lib/opamp.ts` (calc-opamp).
- `python tests/ui/opamp.py` зелёный на 375 px и в обеих темах после реализации UI
  (front-opamp); требуется запущенный dev-сервер.
- QA не ослаблял тесты: все 14 векторов и границы покрыты, `lib/opamp.ts` не создавался.
