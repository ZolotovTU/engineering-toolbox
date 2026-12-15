# SHIP — PROBE-02: SMD passive decoder

- Ветка/PR: `feat/smd-decoder`, PR #31. Коммиты изначально сделаны в
  локальный `main` и не пушились в `origin/main`; затем вынесены в ветку —
  PR-гейт и branch protection пройдены штатно.
- Коммиты: `d4f3827` (docs/исследование), `a755485` (SMD-декодер), далее —
  правки по AI-ревью.
- Чек-лист:
  - [x] `npm run check`
  - [x] `python -X utf8 tests/ui/smd.py`
  - [x] `python -X utf8 tests/ui/a11y.py` (fail-closed без axe, axe-core в devDependencies)
  - [x] AI review (CI `review.yml`) — замечания разобраны, повторный прогон после push
  - [ ] Security-проверка (сканеры CI) — после push
- После мержа: обновить статус PROBE-02 в ROADMAP/STATE.
