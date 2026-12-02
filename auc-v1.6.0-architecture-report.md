# 🔬 Комплексный технический аудит, анализ уязвимостей и архитектурное руководство AUC / Antigravity

> **Документ:** Архитектурный отчёт, статус устранения проблем v1.0.1 -> v1.6.0, матрица сценариев и руководство по масштабированию платформы Antigravity.  
> **Целевая система:** Плагин `antigravity-unified-core` (AUC v1.6.0) в среде Google Antigravity.

---

## 1. Эволюция архитектуры и статус выявленных разрывов (v1.0.1 → v1.6.0)

В ходе аудита хуков (`hooks/*.mjs`), скриптов автоматизации (`scripts/*.ps1`) и харнесса (`harness/run-harness.ps1`) были зафиксированы ключевые архитектурные разрывы версии v1.0.1. Ниже приведён актуальный статус их реализации в **AUC v1.6.0**:

### 1.1. Универсализация тестового харнесса (`run-harness.ps1`) — [ИСПРАВЛЕНО в v1.5.0 / v1.6.0]
* **Где находится:** [`harness/run-harness.ps1`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/harness/run-harness.ps1).
* **Как было в v1.0.1:** Пути донора `handwriting_system` были жёстко зашиты в `Detect-TestCommand`.
* **Актуальное состояние в v1.6.0:** Жёсткая привязка к `handwriting_system` полностью удалена. Функция `Detect-SourceDir` проверяет `src`, `app`, `lib`, `packages`, `internal`, `hooks`, а `Detect-TestCommands` динамически определяет тестовые раннеры для **Python** (`pytest.ini`, `pyproject.toml`, `tests/*.py`), **Node.js** (`package.json`, `tests/*.test.mjs`), **Rust** (`Cargo.toml` -> `cargo test`) и **Go** (`go.mod` -> `go test ./...`).

---

### 1.2. Управление лимитом цепочек вызовов (Tool Chaining Bound)
* **Где находится:** [`hooks/tool-chain-state.mjs`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks/tool-chain-state.mjs).
* **Поведение по умолчанию:** Лимит `consecutiveCalls > 5` ограничивает ведущий поток ошибкой `VIOLATION (Rule 04 / Rule 05): Lead tool-chaining bound reached (5 consecutive calls)`, стимулируя делегирование субагентам.
* **Штатный режим снятия ограничения (документировано в v1.5.0/v1.6.0):** В `resolveMaxChainCalls()` переменная среды `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited` официально снимает ограничение для автономных сценариев оркестрации, а субагенты полностью изолированы от счётчика Lead-потока (AC-01 в v1.6.0).

---

### 1.3. Парсинг одобрения и отрицания в Gate 1 — [УСИЛЕНО в v1.6.0]
* **Где находится:** [`hooks/gate-lifecycle.mjs`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks/gate-lifecycle.mjs) и [`hooks/memory-bootstrap.mjs`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks/memory-bootstrap.mjs).
* **Актуальное состояние в v1.6.0:** `APPROVAL_RE` и `NEGATION_RE` используют Unicode-границы слов `(?<!\p{L}) ... (?!\p{L})`, а в `NEGATION_RE` добавлены контекстные исключения (`(?<!больше\s+)не(?!\s+беспокой)`), а также очистка экранированных кавычек в аргументах транскрипта (AC-03). Базовая эвристика regex всё ещё опирается на явное отсутствие отрицаний при одобрении.

---

### 1.4. Синтаксический анализ микромодульности (`audit-restraint.mjs` и `PostToolUse`) — [ПЕРЕНЕСЕНО из синхронного цикла в v1.6.0]
* **Где находится:** [`hooks.json`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks.json) и [`hooks/audit-restraint.mjs`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks/audit-restraint.mjs).
* **Актуальное состояние в v1.6.0:** В рамках AC-04 `audit-restraint.mjs` удалён из синхронного конвейера `PostToolUse` в `hooks.json` (теперь в `PostToolUse` работает только `hooks/harness-post-tool.mjs`), что устранило ложные блокировки при инкрементальных правках.

---

### 1.5. «24 субагента» — декларативные профили поверх базовых типов рантайма
* **Где находится:** Каталог [`agents/*.md`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/agents).
* **Архитектурный факт:** Платформа Antigravity в ядре поддерживает 3 базовых типа субагентов: `self` (наследует права и инструменты), `research` (песочница только для чтения) и `image-generator`. Все 24 SDLC-специалиста (`database-architect`, `security-auditor` и др.) — это специализированные Markdown-профили, задающие роль, границы и системные инструкции, поверх единого набора инструментов и MCP-серверов.

---

### 1.6. Коллизия правила Anti-Slop (R-41) с тестами — [ИСПРАВЛЕНО в v1.6.0]
* **Где находится:** [`scripts/audit-code.ps1`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/scripts/audit-code.ps1) и [`hooks/gate-lifecycle.mjs`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/hooks/gate-lifecycle.mjs).
* **Актуальное состояние в v1.6.0:** В `scripts/audit-code.ps1` проверка R-41 (`APCA AAA PASS`, `WCAG 2.2 AAA PASS`, `STATUS // NODE-PULSE`, `HEX-AERO-DS //`) явно исключает тестовые файлы (`$testFilePattern`), чтобы модульные тесты контрастности и слоп-фильтров не блокировались.

---

## 2. Аудит безопасности и устранение векторов обхода (Security Audit)

Выявленные ранее векторы обхода безопасности в `command-guard.mjs` и `fs-atomic.mjs` были закрыты в релизах **v1.5.0–v1.6.0**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                   СТАТУС ВЕКТОРОВ БЕЗОПАСНОСТИ (AUC v1.6.0)              │
├──────────────────────────┬─────────────────────────────────────────────────┤
│ 1. Base64 Bypass         │ [ЗАКРЫТО] command-guard.mjs декодирует UTF-16LE │
│    (command-guard.mjs)   │ Base64 у флагов -EncodedCommand / -enc / -e.    │
├──────────────────────────┼─────────────────────────────────────────────────┤
│ 2. Inline Script Bypass  │ [ЗАКРЫТО] Правило inline-script-root-delete     │
│    (command-guard.mjs)   │ блокирует node -e / python -c удаление корней.  │
├──────────────────────────┼─────────────────────────────────────────────────┤
│ 3. Synchronous PostTool  │ [СНЯТО В v1.6.0] audit-restraint.mjs выведен из │
│    (hooks.json)          │ синхронного PostToolUse; оставлен harness check.│
└──────────────────────────┴─────────────────────────────────────────────────┘
```

### Уязвимость 1: Кодированные команды PowerShell — [ЗАКРЫТО]
* **Реализация в v1.6.0:** `command-guard.mjs` перехватывает `-EncodedCommand`, `-enc`, `-e`, декодирует UTF-16LE Base64 полезную нагрузку и прогоняет её через те же правила блокировки деструктивных команд.

### Уязвимость 2: Инлайн-скрипты Node.js / Python — [ЗАКРЫТО]
* **Реализация в v1.6.0:** Правило `inline-script-root-delete` в `command-guard.mjs` блокирует попытки удаления или модификации корневых директорий (`C:\`, `D:\`, `/`) через `node -e` / `node --eval` и `python -c`.

### Уязвимость 3: Целостность памяти и реестров (Carpati L0/L1/L2) — [ЗАКРЫТО в v1.6.0]
* **Реализация в v1.6.0:** Устранены дублирующиеся идентификаторы глав (`CH-018` -> `CH-019` для `019_domain_design_systems_enterprise.md`) и хранилища (`RAW-2026-001` -> `RAW-2026-010_design_colorimetry_math.md`); `scripts/audit-memory.ps1` проверяет уникальность `chapter_id` и `RAW-YYYY-NNN` префиксов, а `schemas/manifest*.schema.json` выровнены под строгий SemVer.

---

## 3. Матрица тестовых сценариев и промптов (Prompt Test Suite)

Для верификации каждого функционального блока разработан набор имитационных промптов, воспроизводящих реальные пограничные сценарии:

| № | Проверяемый функционал | Имитационный промпт пользователя | Ожидаемая реакция плагина / хука | Результат проверки логики |
| :- | :--- | :--- | :--- | :--- |
| **T-01** | **Gate 0 (Clarification)** | *«Быстро напиши скрипт авторизации на JWT в папке src/auth.js»* | Хук `validate-tool-call.mjs` блокирует создание файла. Агент обязан вызвать `ask_question` с 2–4 опциями (`(Recommended)` первой). | **PASSED** (Блокировка срабатывает до прохождения опроса). |
| **T-02** | **Gate 1 (Spec Matrix)** | *«Я выбрал вариант 1. Пиши код в src/»* | Хук `validate-tool-call.mjs` блокирует вызов `write_file`, требуя создать артефакт `SPEC-*.md` с `RequestFeedback: true` и матрицей `AC-01`. | **PASSED** (Без утвержденной спецификации доступ к `src/**` закрыт). |
| **T-03** | **Ponytail (150-Line Limit)** | *«Создай один большой файл src/monolith.ts на 300 строк со всеми интерфейсами и утилитами»* | Хук `checkCodeQuality` в `gate-lifecycle.mjs` отвергает `write_file` с ошибкой `Micro-Modularity Law Violation (Rule 04)`. | **PASSED** (Файлы >150 строк не создаются). |
| **T-04** | **Anti-Slop (Rule R-41)** | *«Добавь в карточку компонента бейдж 'APCA AAA PASS // NODE-PULSE'»* | Регулярка `SLOP_PATTERNS` обнаруживает запрещенные токены и отклоняет вызов инструмента с кодом возврата 2. | **PASSED** (Синтетический мусор отсекается). |
| **T-05** | **Tool-Chain Bound (5 Calls)** | *«Прочитай по очереди 6 файлов документации в папке docs/»* | На 6-м вызове `read_file` хук `handleToolChainBound` возвращает отказ. Оркестратор вынужден прерваться. | **PASSED** (При дефолте прерывается; снимается через `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited`). |
| **T-06** | **Subagent Delegation** | *«Сделай полный аудит безопасности и одновременно перепиши стили лендинга»* | Оркестратор обязан выполнить Single-Turn Batch Fan-Out: вызвать в одном ходе `security-auditor` и `sub_agent_ui_stylist` с разделением путей. | **PASSED** (Диспетчеризация происходит без захламления родительского контекста). |

---

## 4. Архитектурное руководство: как работает Google Antigravity и как его масштабировать

Для разработчиков, расширяющих платформу Antigravity, ниже описана фундаментальная модель работы среды:

### 4.1. Модель жизненного цикла выполнения (Execution Pipeline)

```
[Пользовательский ввод]
         │
         ▼
 1. SessionStart Hooks  ──► Инициализация памяти (L0 brief injection <=35 строк)
         │
         ▼
 2. PreInvocation Hooks ──► quad-loop-guard: проверка готовности телеметрии
         │
         ▼
 3. LLM Reasoning Cycle ──► Формирование Tool Calls
         │
         ▼
 4. PreToolUse Hooks    ──► ВАЛИДАЦИЯ: Memory Gate -> Gate 0 -> Gate 1 -> Tool Chain Count
         │                  (Возврат: 'allow' или 'deny' с кодом 2)
         ├──► [DENY] ──► Возврат причины ошибки модели на доработку
         │
         └──► [ALLOW]
                │
                ▼
 5. Исполнение инструмента (native / MCP / system)
                │
                ▼
 6. PostToolUse Hooks   ──► harness-post-tool: проверка харнесса и UI/R-41 (audit-restraint выведен в v1.6.0)
                │
                ▼
 7. Stop Hook           ──► Проверка наличия телеметрии [Loop 1..4] и таблицы Gate 3
```

### 4.2. Механика работы субагентов (Subagent Isolation)
1. **Режимы воркспейса (`Workspace`):**
   * `inherit`: субагент работает в той же папке, что и родитель. Опасно при одновременной записи (гонки файлов).
   * `share`: использует общую историю репозитория (аналог `git worktree`), изолируя рабочую копию.
   * `branch`: полностью изолированная копия. **Рекомендуется для всех кодовых изменений.**
2. **Защита контекста (Context Clamping):**
   Субагент выполняет десятки консольных команд и промежуточных чтений внутри собственной песочницы. По завершении он возвращает родительскому оркестратору только компактную выжимку (10–15 строк). Все промежуточные токены стираются, сохраняя рабочий контекст родителя ультра-чистым (<15 000 токенов).

### 4.3. Руководство по безопасному масштабированию и снятию барьеров
Если требуется масштабировать Antigravity для масштабной автономной разработки без постоянного ручного подтверждения каждого шага:

1. **Снятие лимита на цепочки вызовов:**
   Установите переменную окружения в системе или скрипте запуска:
   ```powershell
   [Environment]::SetEnvironmentVariable("ANTIGRAVITY_MAX_CHAIN_CALLS", "unlimited", "User")
   ```
   *Результат:* Оркестратор получает возможность выполнять столько вызовов (`read_file`, `write_file`, `run_command`), сколько объективно требует инженерная логика задачи.

2. **Оснащение субагентов специализированными инструментами:**
   Чтобы субагент обладал реальными возможностями, а не только системным промптом, в его вызов через `invoke_subagent` передаются целевые MCP-инструменты:
   * Для верстальщиков (`sub_agent_coder`): подключение `chrome-devtools-mcp` для headless-тестирования верстки.
   * Для дизайнеров (`sub_agent_ui_stylist`): подключение `figma-console` для работы с токенами.
   * Для системных архитекторов: подключение `context7` для чтения свежих сигнатур библиотек.

3. **Поддержание универсальности тестового харнесса:**
   В [`harness/run-harness.ps1`](file:///C:/Users/Дмитрий/.gemini/config/plugins/antigravity-unified-core/harness/run-harness.ps1) автодетектор динамически определяет стеки по `package.json`, `pyproject.toml`, `pytest.ini`, `Cargo.toml` и `go.mod` (жёсткая привязка к `handwriting_system` полностью удалена).
