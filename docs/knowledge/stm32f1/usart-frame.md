---
library_id: /xywml/stm32f1_hal_doc
topic: USART: кадр и включение передатчика
source_url: https://github.com/xywml/stm32f1_hal_doc/blob/main/STM32F107xC_User_Manual/stm32f1xx__ll__usart_8h_source.html
source_title: STM32F1 LL USART · control registers
---
Формат кадра USART задаётся регистрами CR1 и CR2.

CR1:
UE (bit 13) — включение USART;
M (bit 12) — длина слова: 0 = 8 бит, 1 = 9 бит;
OVER8 (bit 15) — режим передискретизации 8 вместо 16;
TE (bit 3) — включение передатчика;
RE (bit 2) — включение приёмника;
TXEIE/RXNEIE — прерывания по опустошению/заполнению буфера.

CR2:
STOP[1:0] — число стоп-битов: 00 = 1, 10 = 2;
CLKEN — тактирование на вывод CK.

CR3:
RTSE/CTSE — аппаратное управление потоком RTS/CTS;
DMAT/DMAR — запросы DMA для передачи и приёма.

Практика: сначала настроить GPIO и BRR, затем CR1 (M, OVER8, TE, RE),
CR2 (STOP), и последним выставить UE. Передачу начинают записью в DR после
установки TE; признак готовности — TXE. Для приёма с DMA включают RXNEIE
или DMAR в зависимости от выбранной схемы.
