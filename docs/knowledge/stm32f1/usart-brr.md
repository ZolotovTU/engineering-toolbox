---
library_id: /xywml/stm32f1_hal_doc
topic: USART: BRR и скорость обмена
source_url: https://github.com/xywml/stm32f1_hal_doc/blob/main/STM32F107xC_User_Manual/stm32f1xx__ll__usart_8h_source.html
source_title: STM32F1 LL USART · baud rate
---
Скорость USART задаётся делителем USARTDIV в регистре BRR. Значение зависит
от тактовой частоты периферии и режима передискретизации (oversampling).

Для OVER8 = 0 (16 выборок на бит): USARTDIV = fCK / (16 × baud).
Для OVER8 = 1 (8 выборок на бит): USARTDIV = fCK / (8 × baud).

BRR хранит целую часть в битах [15:4] и дробную в битах [3:0]. При OVER8
дробная часть занимает биты [2:0], а бит 3 не используется.

LL-функция LL_USART_SetBaudRate(USARTx, PeriphClk, OverSampling, BaudRate)
считает и записывает BRR; LL_USART_GetBaudRate возвращает скорость по
текущему BRR, частоте и режиму передискретизации.

Порядок настройки: включить тактирование USART и GPIO, настроить выводы
(TX — альтернативная функция push-pull, RX — вход), задать CR1 (M, OVER8,
TE, RE), затем BRR и только потом установить UE. При изменении частоты
пересчитывать BRR.
