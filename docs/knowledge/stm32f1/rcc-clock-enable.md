---
library_id: /xywml/stm32f1_hal_doc
topic: RCC: включение тактирования периферии
source_url: https://github.com/xywml/stm32f1_hal_doc/blob/main/STM32F103xG_User_Manual/group__RCC__APB2__Clock__Enable__Disable.html
source_title: STM32F1 HAL manual · RCC APB2 clock enable
---
Перед обращением к регистрам периферии нужно включить её тактирование в RCC.
На STM32F1 периферия распределена по шинам APB1 и APB2.

APB2 (RCC_APB2ENR): GPIOA–GPIOG (биты IOPAEN, IOPBEN, … IOPGEN), AFIOEN,
USART1EN, SPI1EN, ADC1EN, TIM1EN.

APB1 (RCC_APB1ENR): USART2/3, TIM2–TIM4, I2C1/2, SPI2, CAN, USB.

В HAL это макросы вида __HAL_RCC_GPIOA_CLK_ENABLE(), которые выставляют
соответствующий бит. В макросе есть чтение регистра после установки бита:
короткая задержка гарантирует, что тактирование уже действует до записи
в регистры периферии.

Проверка состояния — макросы __HAL_RCC_GPIOA_CLK_ENABLED() или чтение бита
в RCC_APB2ENR. Отключение — сброс бита (__HAL_RCC_GPIOA_CLK_DISABLE()).

Типичная ошибка: настроить GPIO до включения тактирования — запись в CRL/CRH
молча игнорируется, вывод остаётся входом.
