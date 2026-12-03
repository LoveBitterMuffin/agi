<div align="center">

<img src="assets/logo.svg" alt="AUC Logo" width="120" height="120" />

# 🧠 AUC — Antigravity Unified Core
### Autonomous Full-Cycle SDLC & Intelligence Core for Google Antigravity

[![Version](https://img.shields.io/badge/version-1.7.0-blue.svg?style=for-the-badge)](plugin.json)
[![Architecture](https://img.shields.io/badge/architecture-Carpati%203--Tier%20L0%2FL1%2FL2-8A2BE2.svg?style=for-the-badge)](memory/)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-Cross--Platform%20Harness%C2%B2-orange.svg?style=for-the-badge)](harness/)
[![Security](https://img.shields.io/badge/security-Base64%20%2B%20Eval%20Hardened-red.svg?style=for-the-badge)](hooks/command-guard.mjs)

<p align="center">
  <b>Продвинутая операционная среда разработки программного обеспечения полного цикла для Google Antigravity.</b><br>
  Трёхуровневая память Carpati (L0/L1/L2), двухконтурная система гейтов, 24 специализированных субагента, объединённые навыки, протокол сдержанности Ponytail и кроссплатформенный 4-стадийный харнесс.
</p>

[Ключевые возможности](#-ключевые-возможности) •
[Архитектура](#-архитектура-экосистемы) •
[24 Специалиста](#-ростер-24-sdlc-специалистов) •
[Установка](#-установка-и-быстрый-старт) •
[Релиз 1.7.0](#-что-нового-в-версии-170)

---

</div>

## 🌟 Ключевые возможности

* **🧠 Трёхуровневая память Carpati (3-Tier L0 / L1 / L2):**
  * `L0 Runtime Working Cache`: сверхкомпактный контекст ($\le 35$ строк), исключающий насыщение токенов.
  * `L1 (Raw Vault)`: неизменяемый архив ТЗ, дампов и логов с точечной адресацией строк (`lines X-Y`).
  * `L2 (Compiled Wiki)`: база знаний архитектурных решений с семантическим версионированием SemVer.
* **🚦 Двухконтурная модель согласования (Gates 0–3):**
  * `Gate 0`: предварительное согласование архитектурных развилок через интерактивный выбор до генерации кода.
  * `Gate 1`: строгое правило *«Нет ТЗ с критериями AC-01..AC-xx — нет изменений в коде»*.
  * `Gate 2 & 3`: промежуточные контрольные точки и приёмка только при наличии таблицы доказательств верификации.
* **⚡ Гибкий лимит цепочек оркестрации:**
  * Лимит по умолчанию — `5` последовательных вызовов Lead-потока; `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited` снимает ограничение для автономных сценариев.
* **🛡️ Усиленная безопасность ядра (Security Hardening):**
  * Автоматический перехват деструктивных команд файловой системы, вложенных оболочек, PowerShell UTF-16LE Base64 и инлайн-скриптов.
* **🧪 Кроссплатформенный тестовый харнесс (`harness/run-harness.mjs`):**
  * Единый Node.js раннер (плюс `.ps1` обёртка для совместимости) с автоопределением стеков Node.js/TypeScript, Python, Rust и Go и экранированием логов.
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
| **🎨 UI/UX & Frontend** | `sub-agent-color-stylist`, `sub-agent-ux-stylist`, `sub-agent-ui-stylist`, `sub-agent-coder` | 8pt сетка, типографика, WCAG/APCA контраст, React/Tailwind, headless browser верстка. |
| **⚙️ Core Engineering** | `orchestrator`, `backend-specialist`, `frontend-specialist`, `database-architect`, `mobile-developer`, `game-developer`, `devops-engineer`, `performance-optimizer` | Высоконагруженные API, микросервисы, стейт, схемы SQL миграций, мобильные стеки, CI/CD, Core Web Vitals. |
| **🛡️ QA, Security & Resilience** | `security-auditor`, `penetration-tester`, `qa-automation-engineer`, `test-engineer`, `debugger`, `code-archaeologist` | OWASP 2025, фаззинг, Playwright E2E сьюты, TDD-конвейеры, анализ дампов ошибок, рефакторинг монолитов. |
| **📋 Product & Intelligence** | `product-manager`, `product-owner`, `project-planner`, `documentation-writer`, `explorer-agent`, `seo-specialist` | Декомпозиция историй, приоритизация MVP, WBS-графы, безопасное исследование репозиториев, GEO/SEO. |

---

## 🚀 Установка и быстрый старт

### Способ 1: Установка в профиль Antigravity (Рекомендуется)
```powershell
git clone https://github.com/LoveBitterMuffin/auc.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-unified-core"
```

### Способ 2: Запуск проверочного набора тестов и харнесса
```powershell
cd "$env:USERPROFILE\.gemini\config\plugins\antigravity-unified-core"
node --test tests/*.test.mjs
node harness/run-harness.mjs
```

---

## 📦 Что нового в версии 1.7.0

* 🔐 **Security & Runtime Hardening (`SPEC-2026-004`):** усилены `hooks/command-guard.mjs` (декодирование вложенных оболочек и UTF-16LE Base64), атомарные блокировки состояния (`hooks/fs-atomic.mjs`) и изоляция субагентов.
* 🧭 **Выравнивание с Antigravity & Unified Skills:** обновлён `plugin.json` (`$schema`, `license`, `keywords`, репозиторий `LoveBitterMuffin/auc`), унифицированы `rules/**`, переведены UI/UX-агенты в kebab-case (`sub-agent-*`) и оптимизированы объединённые навыки (`skills/`).
* 🧪 **Кроссплатформенный харнесс (`harness/run-harness.mjs`):** единый 4-стадийный Node.js раннер (с `.ps1` обёрткой) и 3-уровневая память Carpati (`L0/L1/L2`) с инвариантом `[LRN-2026-001]`.
* 🧱 **Design Systems & Taste Canon (`SPEC-2026-002`, `SPEC-2026-003`):** главы `CH-019`, `CH-098`, протокол `06-taste-epistemic-protocol.md`, `data/taste-canon.json` и аудит UI/RU-локали.

---

## 📄 Лицензия
Распространяется под лицензией MIT. Подробности в файле [LICENSE](LICENSE) или [plugin.json](plugin.json).
