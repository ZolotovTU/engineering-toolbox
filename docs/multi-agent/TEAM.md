# Команда: итоговая конфигурация

Проект: PROBE, вкладка «ОУ» (операционные усилители) на `/tools`.
Схема работы: `docs/multi-agent/PLAN.md`. Этот файл — состав команды, модели и права.

## 1. Состав

| Роль | Агент | Модель (polza.ai) | Тип | Пишет | Не делает |
| --- | --- | --- | --- | --- | --- |
| Оркестратор | `build` (primary) | `deepseek/deepseek-v4.1-flash-1017` | primary | контракт, handoff, README, судейство, merge | код фич, тесты |
| QA | `qa-opamp` | `qwen/qwen4-35b-a3b` | subagent | тесты до кода (`tests/unit/opamp.test.mjs`, `tests/ui/opamp.py`) | код приложения |
| Calc | `calc-opamp` | `deepseek/deepseek-v4.1-flash-1017` | subagent | `lib/opamp.ts` | тесты, UI |
| Front | `front-opamp` | `google/gemma-4-26b-a4b-it` | subagent | вкладка, SVG, `tool-hub.tsx` | `lib/`, тесты |
| Жюри | `reviewer-gemini` | `google/gemini-2.5-flash-lite` | subagent, read-only | только `VERDICT` и findings | любые правки |

Фактическое отклонение: оркестратор работал на модели сессии DeepSeek V4.1
Flash. Haiku был в плане, но сессия не переключена; это зафиксировано в README.

Почему такие модели:

- **Qwen4** для QA: точная работа с тестами, уже в конфиге.
- **DeepSeek** для расчётного ядра: дешёвый вывод, формулы проверяются тестами QA.
- **Gemma 4 26B A4B** для UI: поддерживает инструменты, дешевле Qwen по выходу.
- **Gemini 2.5 Flash Lite** в жюри: независима от оркестратора, поддерживает
  инструменты, дешёвая. Локальный прогон не дал валидного `VERDICT`
  (`REVIEW-GEMINI.md`); приёмка модуля 6 — CI review.

## 2. Правила доступа

Все агенты: первое правило `deny *`, далее только явные `allow`.

- **qa-opamp**: read `**`; edit — 4 файла (тесты и два отчёта); shell — `npm run test:unit`, `npm run check`, `python tests/ui/opamp.py`.
- **calc-opamp**: read `**`; edit — `lib/opamp.ts` и два handoff-файла; shell — `npm run test:unit`, `npm run typecheck`.
- **front-opamp**: read `**`; edit — 5 файлов вкладки и handoff `STATUS-FRONT.md`; shell — `npm run lint`, `npm run typecheck`, `npm run build`.
- **reviewer-gemini**: read — только `pr.diff` и `stat.txt`.

Общие ограничения для всех dev-агентов:

- нет `git push`, `commit`, `merge`;
- нет доступа к `.env`, `.github/`, `.opencode/`, `scripts/`, `opencode.json`, `backend/`;
- нет сети, нет установки пакетов;
- `steps`: qa-opamp 20, calc-opamp 40, front-opamp 40, reviewer-gemini 15;
- контракт (`OPAMP-CONTRACT.md`) — источник правды; если он мешает, агент останавливается и пишет в статус.

## 3. Бюджеты токенов (output)

| Роль | Бюджет | При 80 % | При 100 % |
| --- | --- | --- | --- |
| Оркестратор (Haiku) | 60k | статус | стоп, HITL |
| QA (Qwen4) | 40k | статус | стоп |
| Calc (DeepSeek) | 50k | статус | стоп |
| Front (Gemma 4) | 60k | статус | стоп |
| Жюри (Gemini Lite) | 20k | — | `REQUEST_CHANGES` и стоп |

## 4. Конфиг моделей (`engineering-toolbox/opencode.json`)

```jsonc
"providers": {
  "polza": {
    "models": {
      "deepseek-v4.1-flash-1017": { "modelID": "deepseek/deepseek-v4.1-flash-1017" },
      "claude-haiku-5.5":         { "modelID": "anthropic/claude-haiku-5.5" },
      "glm-5.3-flash":            { "modelID": "z-ai/glm-5.3-flash" },
      "qwen4-35b-a3b":            { "modelID": "qwen/qwen4-35b-a3b" },
      "gemini-2.5-flash-lite":    { "modelID": "google/gemini-2.5-flash-lite" },
      "gemma-4-26b-a4b":          { "modelID": "google/gemma-4-26b-a4b-it" }
    }
  }
}
```

## 5. Статус

Сделано:

- Агенты в `.opencode/agents/`: `qa-opamp`, `calc-opamp`, `front-opamp`, `reviewer-gemini`.
- Гард `scripts/check_reviewer_permissions.py`: отдельная проверка dev-агентов (только перечисленные файлы и команды), `steps` — положительное целое, жюри `reviewer-gemini` с пином модели. Проверка: `OK reviewer permissions (7 agents)`.
- Тесты `backend/tests/test_reviewer_permissions.py`: 65 пройдено.

Не сделано:

- Старые копии в `docs/multi-agent/agents/` не удалены: оболочка запретила удаление. Их можно удалить вручную, на работу команды они не влияют.
- `OPAMP-CONTRACT.md`, коммит в `main`, worktree.
