<div align="center">

<img src="assets/logo.svg" alt="AUC Logo" width="120" height="120" />

# 🧠 AUC — Antigravity Unified Core
### Autonomous Full-Cycle SDLC & Intelligence Core for Google Antigravity

[![Version](https://img.shields.io/badge/version-1.6.1-blue.svg?style=for-the-badge)](plugin.json)
[![Tests](https://img.shields.io/badge/tests-74%20passed-brightgreen.svg?style=for-the-badge)](tests/)
[![Architecture](https://img.shields.io/badge/architecture-Carpati%20L0%2FL1%2FL2-8A2BE2.svg?style=for-the-badge)](memory/)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-Universal%20Harness%C2%B2-orange.svg?style=for-the-badge)](harness/)
[![Security](https://img.shields.io/badge/security-Base64%20%2B%20Eval%20Hardened-red.svg?style=for-the-badge)](hooks/command-guard.mjs)

<p align="center">
  <b>Продвинутая операционная среда разработки программного обеспечения полного цикла для Google Antigravity.</b><br>
  Трёхуровневая память Carpati, двухконтурная система гейтов, 24 специализированных субагента, протокол сдержанности Ponytail и автономный 4-стадийный харнесс.
</p>

[Ключевые возможности](#-ключевые-возможности) •
[Архитектура](#-архитектура-экосистемы) •
[24 Специалиста](#-ростер-24-sdlc-специалистов) •
[Установка](#-установка-и-быстрый-старт) •
[Релиз 1.6.1](#-что-нового-в-версии-161)

---

</div>

## 🌟 Ключевые возможности

* **🧠 Трёхуровневая память Carpati (L0 / L1 / L2):**
  * `L0 Runtime Working Cache`: сверхкомпактный контекст ($\le 35$ строк), исключающий насыщение токенов.
  * `Layer 1 (Raw Vault)`: неизменяемый архив ТЗ, дампов и логов с точечной адресацией строк (`lines X-Y`).
  * `Layer 2 (Compiled Wiki)`: база знаний архитектурных решений с семантическим версионированием SemVer.
* **🚦 Двухконтурная модель согласования (Gates 0–3):**
  * `Gate 0`: предварительное согласование архитектурных развилок через интерактивный выбор до генерации кода.
  * `Gate 1`: строгое правило *«Нет ТЗ с критериями AC-01..AC-xx — нет изменений в коде»*.
  * `Gate 2 & 3`: промежуточные контрольные точки и приёмка только при наличии таблицы доказательств верификации.
* **⚡ Безлимитный режим оркестрации (v1.6.0):**
  * Поддержка непрерывных цепочек вызовов через `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited`.
* **🛡️ Усиленная безопасность ядра (Security Hardening):**
  * Автоматический перехват деструктивных команд файловой системы, PowerShell Base64 и инлайн-скриптов.
* **🧪 Универсальный тестовый харнесс (Universal Harness²):**
  * Автоопределение тестовых сьютов для Node.js/TypeScript, Python, Rust и Go с экранированием логов.
* **✂️ Инженерная сдержанность Ponytail & Микромодульность:**
  * Лестница сдержанности из 7 ступеней; лимиты: файлы $\le 150$ строк, функции $\le 30$ строк.

---

## 🏛️ Архитектура экосистемы

```
                                  [Пользователь]
                                        │
                                        ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │  Loop 1: Стратегическое выравнивание и гейты (Human-in-the-Loop)      │
    │  • Gate 0: Интерактивный опрос и пресеты архитектуры                  │
    │  • Gate 1: Формирование SPEC-YYYY-NNN с матрицей приёмки AC-xx       │
    └───────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │  Loop 2: Выбор субагентов и сдержанность (Selection & Restraint)      │
    │  • Принцип «Reuse before Create» (аудит реестра с порогом >= 0.6)     │
    │  • 7-ступенчатая лестница сдержанности Ponytail (минус 40-50% кода)   │
    └───────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │  Loop 3: Параллельный рой и исполнение (Swarm & Shielded Execution)   │
    │  • Single-Turn Parallel Fan-Out (одновременный запуск независимых)    │
    │  • Экранирование тяжелых логов консоли в scratch/*.log                │
    │  • Ограниченный диалог Coder <-> Reviewer (максимум 2 раунда)         │
    └───────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │  Loop 4: Самообучение и память (Harness² & Memory Synchronization)    │
    │  • 4-стадийный харнесс (Память -> Микромодули -> Тесты -> Релизы)     │
    │  • Запись уроков и инвариантов в 099_learnings.md                     │
    │  • Синхронизация L0 (<35 строк) / L1 Vault / L2 Wiki                  │
    └───────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
                             [Gate 3: Сдача задачи]
                          Таблица доказательств AC-xx
```

---

## 👥 Ростер 24 SDLC-специалистов

| Домен | Роли субагентов | Профиль компетенций |
| :--- | :--- | :--- |
| **🎨 UI/UX & Frontend** | `sub_agent_color_stylist`, `sub_agent_ux_stylist`, `sub_agent_ui_stylist`, `sub_agent_coder` | 8pt сетка, типографика, WCAG/APCA контраст, React/Tailwind, headless browser верстка. |
| **⚙️ Core Engineering** | `orchestrator`, `backend-specialist`, `frontend-specialist`, `database-architect`, `mobile-developer`, `game-developer`, `devops-engineer`, `performance-optimizer` | Высоконагруженные API, микросервисы, стейт, схемы SQL миграций, мобильные стеки, CI/CD, Core Web Vitals. |
| **🛡️ QA, Security & Resilience** | `security-auditor`, `penetration-tester`, `qa-automation-engineer`, `test-engineer`, `debugger`, `code-archaeologist` | OWASP 2025, фаззинг, Playwright E2E сьюты, TDD-конвейеры, анализ дампов ошибок, рефакторинг монолитов. |
| **📋 Product & Intelligence** | `product-manager`, `product-owner`, `project-planner`, `documentation-writer`, `explorer-agent`, `seo-specialist` | Декомпозиция историй, приоритизация MVP, WBS-графы, безопасное исследование репозиториев, GEO/SEO. |

---

## 🚀 Установка и быстрый старт

### Способ 1: Установка в профиль Antigravity (Рекомендуется)
```powershell
git clone https://github.com/LoveBitterMuffin/antigravity-unified-core.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-unified-core"
```

### Способ 2: Запуск проверочного набора тестов
```powershell
cd "$env:USERPROFILE\.gemini\config\plugins\antigravity-unified-core"
node --test tests/*.test.mjs
```
*(Ожидаемый результат: 74 tests passed, 0 failures).*

---

## 📦 Что нового в версии 1.6.1

* 🧪 **Runtime UI & Locale Audit (`SPEC-2026-003`):** аудит UI/RU-локали в `scripts/audit-code.ps1`, пост-обработка `hooks/harness-post-tool.mjs` и CLI-сниппет `scripts/dom-audit-snippet.mjs --print`.
* 🧱 **Design Systems & Taste Canon (`SPEC-2026-002`):** главы `CH-019` (`019_domain_design_systems_enterprise.md`), `CH-098` (`098_taste_canon.md`), протокол `06-taste-epistemic-protocol.md` и `data/taste-canon.json` v1.1.0.
* 🛡️ **Runtime Parity & Hook Isolation (`SPEC-2026-001`):** оптимизация бюджета `rules/*.md` и `skills/*/SKILL.md`, жёсткая изоляция воркспейса в хуках, очистка дублей `scripts/data/**` и `scripts/hook-*.ps1`.

* 🎨 **Ребрендинг AUC:** официальный переход на **AUC (Antigravity Unified Core)** с новым вектором `assets/logo.svg`.
* 🤖 **Автодетекция субагентов (AC-01):** парсинг транскриптов и изоляция субагентов от Lead-сессий.
* 🧹 **Чистый контекст (AC-02):** переход на `systemMessage` и дедупликация напоминаний (0 спама в истории).
* 🔍 **Надёжный парсинг (AC-03):** очистка экранированных кавычек в путях транскрипта и фильтрация отрицаний в спеках.
* ⚡ **Неблокирующий PostToolUse (AC-04):** вынос `audit-restraint` из синхронных хуков вызова инструментов.
* 🚦 **Исправление логики гейтов (AC-05):** допуск `research`-субагентов до Gate 0 и учёт `read_file`/`view_file`.
* 📊 **Расширенный тестовый пакет:** 74 автотеста Node.js (100% green), 17 тестов Python Toolkit, 150 тестов Engine, 70 навыков и 24 агента.

---

## 📄 Лицензия
Распространяется под лицензией MIT. Подробности в файле [LICENSE](LICENSE) или [plugin.json](plugin.json).
