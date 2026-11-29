---
library_id: /xywml/stm32f1_hal_doc
topic: GPIO CRL/CRH: режимы и CNF
source_url: https://github.com/xywml/stm32f1_hal_doc/blob/main/STM32F103xG_User_Manual/group__GPIO__Private__Constants.html
source_title: STM32F1 HAL manual · GPIO private constants
---
Каждый вывод GPIO настраивается четырьмя битами: MODEy[1:0] и CNFy[1:0].
Регистр GPIOx_CRL управляет выводами 0–7, GPIOx_CRH — выводами 8–15,
по 4 бита на вывод (сдвиг = номер вывода × 4).

MODEy задаёт режим и скорость:
00 — вход (состояние после сброса);
01 — выход 10 МГц;
10 — выход 2 МГц;
11 — выход 50 МГц.

CNFy для входа:
00 — аналоговый режим;
01 — плавающий вход;
10 — вход с подтяжкой (направление задаёт бит ODR);
11 — зарезервировано.

CNFy для выхода:
00 — push-pull;
01 — open-drain;
10 — альтернативная функция push-pull;
11 — альтернативная функция open-drain.

Практика: сначала включить тактирование порта (RCC), затем записать CRL/CRH;
для open-drain и подтяжек учитывать состояние ODR. После сброса все выводы —
плавающие входы.
