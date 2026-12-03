# Changelog

All notable changes to the **AUC** (`antigravity-unified-core`) plugin will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.7.0] - 2026-12-03

### Security
- **SPEC-2026-004 (Phase 1 Hardening):** Strengthened `hooks/command-guard.mjs` and hook state isolation (`hooks/fs-atomic.mjs`, `hooks/gate-lifecycle.mjs`) against nested shell wrappers, UTF-16LE Base64 payloads, inline interpreter root deletions, and non-atomic state writes.

### Changed
- **Antigravity Plugin & Rules Alignment (`SPEC-2026-004`):** Updated `plugin.json` (`1.7.0`, `$schema`, `license`, `keywords`, `github.com/LoveBitterMuffin/auc` URLs, 3-Tier L0/L1/L2 description); removed legacy donor-repo paths and nonexistent tool references from `rules/**`; fixed relative memory links and `../references/mcp-catalog.md`; aligned kebab-case `sub-agent-*` roster and cross-platform `harness/run-harness.mjs` references; removed redundant `rules/references/subagent-contracts.md`.
- **Carpati 3-Tier Memory & Docs Cleanup:** Unified `memory/` on 3-Tier Carpati Memory (`L0/L1/L2`), linked `RAW-2026-001` in `000_overview.md` (`1.0.1`), logged `[LRN-2026-001]` in `099_learnings.md` (`1.0.1`), updated `memory/Index.md` and `memory/MOC.md`, removed stale `auc-v1.6.0-architecture-report.md`, and updated `README.md` and `.gitignore`.

## [1.6.1] - 2026-12-03

### Added
- **SPEC-2026-003 (Runtime UI & Locale Audit Wiring)**: Updated `scripts/audit-code.ps1` (`status --porcelain -uall` and non-Git UI/RU-locale directory scan), wired `auditUiContent` into `hooks/harness-post-tool.mjs` with incident logging and `injectSteps` feedback, added `--print` CLI to `scripts/dom-audit-snippet.mjs`, and expanded `tests/audit-ui.test.mjs`.

### Changed
- **Runtime Parity, Rules Budget & Hook Workspace Isolation (`SPEC-2026-001`)**: Compressed `rules/*.md` and `skills/*/SKILL.md` for context-window budget efficiency, hardened hook workspace isolation (`hooks/fs-atomic.mjs`, `hooks/session-start.mjs`, `hooks/gate-lifecycle.mjs`, `hooks/memory-bootstrap.mjs`, `hooks/quad-loop-guard.mjs`), and unified IDE/CLI runtime parity (`scripts/sync-workspace-core.mjs`, `scripts/component_registry.py`, `scripts/validate_kit.py`).
- **Repository & Data Cleanup**: Removed duplicated `scripts/data/**` and obsolete `scripts/hook-*.ps1` wrappers; updated `.gitignore` for `.pytest_cache/`, `harness_incidents.json`, `.DS_Store`, and `Thumbs.db`.

## [1.6.0] - 2026-12-01

### Added
- **SPEC-2026-002 (Design Systems & Enterprise UI Canon)**: Distilled 9-layer Design System & Enterprise UI disciplines into `memory/wiki/chapters/019_domain_design_systems_enterprise.md` (`CH-019` v1.0.0) and `018_domain_web_design_disciplines.md` (`CH-018` v1.0.0), enriched `data/taste-canon.json` (`1.1.0`) with `DS-01`..`DS-04`.
- **Taste, RL Preference Loop & Epistemic Protocol**: Registered `CH-098` (`098_taste_canon.md`), `rules/06-taste-epistemic-protocol.md`, `taste-rl-loop`, and `academic-fact-verify`.

### Changed
- **AUC Rebrand (`antigravity-unified-core`)**: Rebranded plugin to **AUC — Antigravity Unified Core** with vector logo `assets/logo.svg` and bumped `plugin.json` to `1.6.0`.
- **Memory & Schema Alignment (`SPEC-2026-001` AC-06)**: Indexed `06-taste-epistemic-protocol.md` in `rules/AGENTS.md`, resolved `CH-018`/`RAW-2026-001` ID collisions (`CH-019`, `RAW-2026-010_design_colorimetry_math.md`), aligned `schemas/manifest*.schema.json` to strict SemVer, and synced release documentation to `1.6.0`.

### Fixed
- **AC-01**: Subagent auto-detection from transcript tail; isolated subagents from Lead sessions.
- **AC-02**: Migrated PreInvocation telemetry to official `systemMessage` contract and deduplicated per turn.
- **AC-03**: Quoted argument stripping (`"\"...\""`) and negation validation in SPEC approval.
- **AC-04**: Removed `audit-restraint.mjs` from synchronous `PostToolUse` pipeline in `hooks.json`; aligned `taste-rl-loop` CLI examples (`-Polarity 0` / `--polarity 0`).
- **AC-05**: Prevented unsafe workspace memory brief injection; allowed read-only research subagents before Gate 0; added `read_file`/`view_file` to `PreToolUse` chain counting.
- **AC-06**: Extended `scripts/audit-code.ps1` to flag R-41 synthetic telemetry stamps in non-test source files and added unique `chapter_id` / `RAW-YYYY-NNN` prefix validation to `scripts/audit-memory.ps1`.

---

## [1.5.0] - 2026-11-10

### Added
- **Universal Multi-Stack Test Detector**: Added cross-platform auto-detection for Python (`pytest`), Node.js (`npm test`, `node --test`), Rust (`cargo test`), and Go (`go test ./...`) in `harness/run-harness.ps1`.
- **E2E Test Suites**: Added comprehensive unit and regression tests in `tests/harness-detector.test.mjs` and expanded `tests/security-and-registry.test.mjs`, expanding total automated test coverage to 32 tests.
- **Project Documentation**: Documented UTF-16LE Base64 security decoding and universal test harness standards in `memory/project-conventions.md`.

### Changed
- **Autonomous Orchestration Unchained**: Standardized default support for `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited` allowing autonomous multi-step orchestration without false tool-chain stalls.
- **Harness Modernization**: Purged legacy project dependencies and hardcoded paths from `harness/run-harness.ps1`.

### Fixed
- **PowerShell Encoded Command Bypass**: Fixed regex and decoding pipeline to detect UTF-16LE Base64-encoded command flags (`-EncodedCommand`, `-enc`, `-e`) in pre-command validation.
- **Drive Root Deletion Prevention**: Blocked destructive root deletion attempts via `node -e` / `node --eval` and `python -c`.

### Security
- **Multi-Engine Destructive Command Shield**: Enforced UTF-16LE Base64 decoding inspection in `hooks/tool-chain-hooks.mjs` and `hooks/command-guard.mjs` before passing commands to PowerShell and shells, preventing evasive destructive payloads.
- **Drive Boundary Isolation**: Prohibited destructive disk operations targeting filesystem roots (`C:\`, `D:\`, `E:\`, `/`) across Windows and Linux environments.

---

## [1.0.1] - 2026-11-09

### Added
- **Carpati 3-Tier L0/L1/L2 Memory Architecture**: Structured L0/L1/L2 memory model with clamped active brief (`<=35` lines), immutable raw vault (L1), and compiled SemVer wiki chapters (L2).
- **Dual-Loop Decision Model**: Interactive Gate 0 inquiry pre-selection and Gate 1 formal specification sign-off.
- **Ponytail 7-Rung Restraint**: Anti-bloat engineering doctrine enforcing code minimalism, stdlib preference, and anti-slop rules.
- **24-Agent SDLC Specialist Roster**: Comprehensive specialist agent configurations across UI/UX, core engineering, QA, resilience, and product strategy.
- **Quad-Loop Execution Telemetry**: Real-time telemetry guard verifying four-loop state transitions and hook lifecycles.

### Changed
- Refactored session start and tool chain monitoring hooks to ensure deterministic memory gates and tool limits.

### Fixed
- Handled edge cases in turn transcript inspection and PowerShell multi-BOM parsing.

### Security
- Baseline destructive command protection blocking `rm -rf`, disk wipes, and unauthorized format commands.
