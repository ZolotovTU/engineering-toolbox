# Исследование проблем: embedded-разработка, электроника и справочные данные

Дата: 2026-12-15

## Зачем это

Перед расширением PROBE нужно опираться на подтверждённые проблемы, а не на
гипотезы. Здесь собраны реальные обсуждения и баги 2020–2026 годов, показано,
что уже существует на рынке, и зафиксировано, какие функции имеет смысл делать
в PROBE, а какие — отложить.

## Метод и качество источников

| Тип источника | Как использовать |
|---|---|
| Stack Overflow / Electronics Stack Exchange | Факт: вопрос задан, сколько просмотров, есть ли ответ, какие решения предлагают практики |
| GitHub issues | Факт: воспроизводимый баг или запрос, дата, число комментариев |
| Hacker News (Show HN / Launch HN) | Сигнал рынка и мнения практиков, но **не статистика**: основатели заинтересованы в оценке продукта |
| Спецификации и даташиты | Эталон для правил и векторов |

Ограничения: выборка не репрезентативна, число просмотров Stack Exchange —
грубый показатель интереса, а не распространённости проблемы. Там, где
источник — заявление основателя продукта, это помечено.

## 1. Datasheet, errata и выбор компонентов

| Дата | Источник | Проблема | Что уже делают |
|---|---|---|---|
| 2025-09-22 | [Show HN: Zenode](https://news.ycombinator.com/item?id=45334385) | Поиск компонентов «застрял в каменном веке»: ~80 млн деталей, строковые значения вместо чисел, конфликты версий datasheet, 3 ТБ неоднородных данных *(заявление основателей)* | Нормализация каталога, числовые фильтры, вопросы к datasheet с подсветкой источника |
| 2026-06-11 | [Show HN: Stillwind](https://news.ycombinator.com/item?id=48494234) | Поиск точной детали «съедает огромное время» и часто даёт плохие результаты; >1000 схем параметров, 130k свойств; перед показом данные верифицируют *(заявление основателей)* | Извлечение параметров LLM + проверка вторым проходом |
| 2026-06-25 | [Show HN: Traces](https://news.ycombinator.com/item?id=48674680) | MPN, цену, наличие и datasheet приходится вручную переносить в схему; «схема должна быть источником истины» | Local-first, MCP к LCSC/Mouser/DigiKey |
| 2025-11-28 | [Show HN: askdocs-mcp](https://news.ycombinator.com/item?id=46081520) | Мануалы не влезают в контекст, LLM плохо отвечает на узкие вопросы, NDA запрещает облако | Локальный RAG по PDF с номерами страниц |
| 2026-03-14 | [HN: RegForge](https://news.ycombinator.com/item?id=47377946) | LLM-парсинг datasheet в карту регистров; комментаторы нашли пропущенные регистры и калибровочные параметры BMP280 | Извлечение + ручная проверка |
| 2026-06-04 | [Show HN: Hydron](https://news.ycombinator.com/item?id=48398109) | Галлюцинации адресов регистров и несуществующих периферий; errata нужно учитывать вместе с datasheet | Предындексированные платформы + PDF/errata |
| 2023-02-09 | [Microchip errata](https://news.ycombinator.com/item?id=34720552) | Поведение кремния отличается от datasheet | Отдельный документ, читается вместе с datasheet |
| 2024-03-16 | [BCM2835 datasheet errata](https://news.ycombinator.com/item?id=39721986) | Ошибки в самом datasheet | Community-errata |

## 2. Modbus: семантика регистров и диагностика

| Дата | Источник | Проблема | Что уже делают |
|---|---|---|---|
| 2026-05-06 | [Gist: Modbus surprises](https://gist.github.com/PhilYeh1212/227a35b12236f1f37dfea0405b12be2b) | В спецификации нет 32-битных значений: ABCD/CDAB/BADC/DCBA; `40001` → адрес 0; «CRC error» чаще тайминг, чем битый бит; FC3 vs FC4 | pymodbus + `struct`, проверка по известному значению, `inter_byte_timeout` |
| 2022-11-03 | [libmodbus #665](https://github.com/stephane/libmodbus/issues/665) | Функции `get/set_float_*` путают байты между версиями | Явные варианты byte order, исправлено в 2024 |
| 2021-12-22 | [libmodbus #614](https://github.com/stephane/libmodbus/issues/614) | Heap buffer overflow в `modbus_reply` при некорректном кадре | Исправление, fuzzing |
| 2026-08-13 | [HN: LLMs are bad at decoding Modbus registers](https://news.ycombinator.com/item?id=49286637) | LLM ненадёжно декодирует регистры Modbus | Детерминированный слой декодирования |
| 2020–2024 | [SE: Modbus register map](https://stackoverflow.com/questions/67579230), [SE: device register mapping](https://stackoverflow.com/questions/74360083/modbus-device-register-mapping-pymodbus), [SE: byte order](https://stackoverflow.com/questions/78710490/byte-order-from-modbus-request) | Вопросы о карте регистров и порядке байт остаются без ответа или решаются вручную | Ручной разбор, pymodbus |

## 3. SMD-маркировка пассивов: EIA-96 и неоднозначности

| Дата | Вопрос | Проблема |
|---|---|---|
| 2020-05-28 | [SE: Smd resistor code = IEE](https://electronics.stackexchange.com/questions/502473/smd-resistor-code-iee) (3586 просмотров) | `IEE` — это `331`, повёрнутый на 180° = 330 Ω |
| 2020-03-05 | [SE: αF SMD resistor coding](https://electronics.stackexchange.com/questions/484596/%ce%b1f-smd-resistor-coding) | `αF` — PTC-предохранитель, а не резистор |
| 2022-10-05 | [SE: 4-digit code upside down](https://electronics.stackexchange.com/questions/637362/is-there-a-way-to-know-if-youre-reading-a-4-digit-smd-resistor-code-upside-down) | `1201` или `1021`: 1.20 kΩ или 1.02 kΩ |
| 2022-10-10 | [SE: Weird resistor code](https://electronics.stackexchange.com/questions/662976/weird-resistor-code) | `0EE` — перевёрнутый `330` = 33 Ω |
| 2023-06-30 | [SE: 4 digit capacitor code](https://electronics.stackexchange.com/questions/672409/4-digit-capacitor-code) | `1135` на конденсаторе — дата-код, а не номинал |
| 2024-03-24 | [SE: Strange resistor in battery charger](https://electronics.stackexchange.com/questions/710777/strange-resistor-in-battery-charger) | `30Y` = 2 Ω по EIA-96 |
| 2025-08-28 | [SE: Identifying part on PS Vita](https://electronics.stackexchange.com/questions/754509/identifying-this-part-on-a-ps-vita-2000) | Двузначный код на 0603 — это не EIA-96 |

Также по теме: [SE: выбор корпусов 0402/0603/0805](https://electronics.stackexchange.com/questions/770773/how-do-i-choose-between-0402-0603-and-0805-resistor-capacitor-packages-in-sche) (2026),
[SE: 0402/1005](https://electronics.stackexchange.com/questions/760425/blowing-open-0402-1005-resistor-by-soldering-it).

### Решение для PROBE

Выбран **полный декодер пассивной SMD-маркировки**: EIA-96, 3/4-значные коды,
R/K-нотация, кандидаты при повороте на 180°, 3-значные коды конденсаторов,
обратный поиск «номинал → код», ближайшие E24/E96. Фича детерминированная, без
AI и без БД; все трактовки показываются списком с предупреждениями.

## 4. SOT-23, диоды, транзисторы, предохранители

Короткие коды SOT-23 и других корпусов не стандартизированы: это
производительская топ-маркировка, часто «код прибора + дата/партия». Один код
может соответствовать разным деталям у разных производителей.

| Дата | Маркировка | Что выяснилось | Источник |
|---|---|---|---|
| 2023 | `C33A` | QX2304L33T; хвостовая `A` — номер партии | [SE 689416](https://electronics.stackexchange.com/questions/689416/sot-23-3-3v-voltage-regulator-identification) |
| 2023 | `01B` + боковая `4` | LP2301BLT1G | [SE 687156](https://electronics.stackexchange.com/questions/687156/identification-of-sot-23-component-with-label-01b-and-sideways-4) |
| 2023 | `AKE87` | Похоже на IRLML2402, но рисунок линий не совпал; «нет гарантии» | [SE 660131](https://electronics.stackexchange.com/questions/660131/help-needed-identifying-mystery-sot-23-component-with-marking-ake87) |
| 2023 | `A0S` / `AOS` | Два кандидата: HSMS-2800 или ISL60002 | [SE 685511](https://electronics.stackexchange.com/questions/685511/identify-this-sot-23-3-device-marked-aos-or-a0s) |
| 2022 | `5091U` | Два кандидата: RP509N001D или R5478N173CD | [SE 613335](https://electronics.stackexchange.com/questions/613335/smd-code-search-marking-5091u) |
| 2023 | `G1` | Несколько вариантов; предположение MMBT5551 по соседнему `J3Y` | [SE 597492](https://electronics.stackexchange.com/questions/597492/help-identifying-a-sot-23-smd-component-with-g1-on-it) |
| 2023 | `R4` | SI3404, но в комментариях — A03400 | [SE 653321](https://electronics.stackexchange.com/questions/653321/identification-of-smd-transistor-with-uncommon-footprint-order-marking-r4-sot) |
| 2022 | `AA43`, `AA44`, `AACB` | Поиск по s-manuals не дал результата | [SE 614060](https://electronics.stackexchange.com/questions/614060/unknown-smd-component) |
| 2026 | `36D2` | 6-пиновый компонент, опознание через форум | [SE 764720](https://electronics.stackexchange.com/questions/764720/identify-a-six-pin-component-with-36d2-marking) |
| 2024 | `GC1MGR` | SOT-23-6 | [SE 724660](https://electronics.stackexchange.com/questions/724660/sot-23-6-smd-marking-code-gc1mgr) |

Предохранители:

| Дата | Маркировка | Что выяснилось | Источник |
|---|---|---|---|
| 2024 | `O` | Littelfuse 437 и Multicomp: 2.5 А / 32 В | [SE 718552](https://electronics.stackexchange.com/questions/718552/need-to-replace-an-smd-fuse-marked-o-image-available) |
| 2023 | `PP` | Bourns MF-PSML300, PTC | [SE 676344](https://electronics.stackexchange.com/questions/676344/looking-for-an-smd-fuse-spare-part-marked-with-pp) |
| 2023 | `6.00` | Оказался керамическим резонатором, не предохранителем | [SE 676128](https://electronics.stackexchange.com/questions/676128/can-a-small-glass-cylinder-with-6-00-marking-be-a-fuse) |

Примеры `A00J` и `104H` подтверждения в открытых источниках не имеют:
`A00J` может быть `A00` + суффикс партии, `104H` — кодом тока `H` + датой/лотом
`104` (или наоборот). Угадывать номинал нельзя.

### Решение для PROBE

SOT-23/диоды/транзисторы/предохранители **не декодируются алгоритмом**.
Возможный backlog — курируемый справочник кандидатов с `source_url`,
`verified_at` и модерацией `editor`/`admin`. Условия запуска: куратор, 30–50
проверенных записей, RLS-политики, предупреждение о неоднозначности.

## 5. Поиск и структуризация справочных данных

| Проблема | Свидетельство | Что уже делают |
|---|---|---|
| Строковые значения вместо чисел, неработающие диапазоны | [Zenode](https://news.ycombinator.com/item?id=45334385) | Нормализация, числовые фильтры |
| Долгий и неудачный поиск детали | [Stillwind](https://news.ycombinator.com/item?id=48494234) | Извлечение параметров + верификация |
| Конфликты версий datasheet и errata | [Zenode](https://news.ycombinator.com/item?id=45334385), [Hydron](https://news.ycombinator.com/item?id=48398109) | Индексация нескольких документов |
| Ручной перенос MPN/цен/наличия в схему | [Traces](https://news.ycombinator.com/item?id=48674680) | MCP к дистрибьюторам, local-first |
| Документация под NDA и большие PDF | [askdocs-mcp](https://news.ycombinator.com/item?id=46081520) | Локальный RAG с номерами страниц |
| Непонятные корпуса и размеры | [SE 770773](https://electronics.stackexchange.com/questions/770773/how-do-i-choose-between-0402-0603-and-0805-resistor-capacitor-packages-in-sche) | Ответы сообщества |

### Backlog для PROBE (не начинать до SMD-декодера)

1. **Параметрический поиск**: нормализованные параметры каталога
   (`catalog_item_params`: ключ, числовое значение, единица, значение в СИ),
   фильтры `min/max`, сравнение 2–3 деталей.
2. **Проверяемость**: `source_url`, `verified_at`, ревизии, «сообщить об ошибке».
3. **Errata-aware ассистент**: новые типы источников `errata`/`application_note`,
   приоритет errata при конфликте с datasheet.

## 6. Что осознанно вне scope PROBE

| Направление | Свидетельства | Почему не сейчас |
|---|---|---|
| Ревью схем / PCB | [Memfault checklist](https://news.ycombinator.com/item?id=41019500), [Traceformer](https://news.ycombinator.com/item?id=46492601), [BoardMint](https://news.ycombinator.com/item?id=47277903), [Traces](https://news.ycombinator.com/item?id=48674680) | Другой домен: парсинг KiCad/Altium, высокая цена ошибки, сильные конкуренты |
| Сборка и тулчейны | [PlatformIO #4345](https://github.com/platformio/platformio-core/issues/4345), [#5018](https://github.com/platformio/platformio-core/issues/5018), [#4270](https://github.com/platformio/platformio-core/issues/4270), [#3417](https://github.com/platformio/platformio-core/issues/3417), [ESP-IDF #17833](https://github.com/espressif/esp-idf/issues/17833), [nanopb #953](https://github.com/nanopb/nanopb/issues/953) | Локальная проблема, слабая защита от LLM-конкурентов |
| HIL-стенды | [Collabora](https://news.ycombinator.com/item?id=45171916), [StandGuard](https://news.ycombinator.com/item?id=49259470), [Groundrun](https://news.ycombinator.com/item?id=50206554) | Нужен доступ к железу, не веб-приложение |
| Безопасность ICS | [FrostyGoop и Modbus](https://news.ycombinator.com/item?id=41049870) | Требует отдельного продукта/данных |

## 7. Проверка до кода

- [ ] 3 коротких интервью с embedded-инженерами/электронщиками: последняя
      маркировка, которую пришлось расшифровывать; как искали; что не сошлось.
- [ ] Golden-set векторов для SMD-декодера из раздела 3 (включая поворот,
      дата-код, 2-значный код, невалидный ввод).
- [ ] Сравнить ответы существующих онлайн-калькуляторов EIA-96 на тех же
      векторах: зафиксировать, где они дают один ответ без предупреждений.
