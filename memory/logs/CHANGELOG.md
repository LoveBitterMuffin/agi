# Changelog

## [1.7.0] - 2026-12-03
### Changed (`SPEC-2026-004`)
- **Plugin & Rules Alignment:** Updated `plugin.json` (`1.7.0`, `$schema`, `license`, `keywords`, `github.com/LoveBitterMuffin/auc` URLs, 3-Tier L0/L1/L2 description), purged legacy donor-repo paths and nonexistent tool refs from `rules/**`, fixed relative memory links and `../references/mcp-catalog.md`, aligned `sub-agent-*` kebab-case UI/UX roster and `harness/run-harness.mjs` references, and removed redundant `rules/references/subagent-contracts.md`.
- **Memory Synchronization:** Unified `memory/` on 3-Tier Carpati Memory (`L0/L1/L2`), expanded [Index.md](../Index.md) and [MOC.md](../MOC.md), linked `RAW-2026-001` in [000_overview.md](../wiki/chapters/000_overview.md) (`1.0.1`), and logged `[LRN-2026-001]` in [099_learnings.md](../wiki/chapters/099_learnings.md) (`1.0.1`).
- **Root Docs & Hygiene:** Removed stale `auc-v1.6.0-architecture-report.md` and updated `README.md`, `CHANGELOG.md`, and `.gitignore`.

## [1.6.1] - 2026-12-03
### Added (`SPEC-2026-003`)
- **AC-01 / AC-02 / AC-03 / AC-05:** Updated `scripts/audit-code.ps1` (`status --porcelain -uall` and non-Git UI/RU-locale directory scan), wired `auditUiContent` into `hooks/harness-post-tool.mjs` with incident logging and `injectSteps` feedback, added `--print` CLI to `scripts/dom-audit-snippet.mjs`, and expanded `tests/audit-ui.test.mjs`.

### Added (`SPEC-2026-002`)
- **AC-01:** Distilled 9-layer Design System & Enterprise UI disciplines into [019_domain_design_systems_enterprise.md](../wiki/chapters/019_domain_design_systems_enterprise.md) (`CH-019` v1.0.0) from `RAW-2026-009_web_design_disciplines_clean.md` with cross-links to `CH-010`, `CH-011`, `CH-012`, `CH-014`, and `CH-017`; registered in `Index.md` and `MOC.md`; enriched `data/taste-canon.json` (`1.1.0`) with `DS-01`..`DS-04` and verified via `tests/taste-ledger.test.mjs`.
- **AC-07:** Updated `memory/logs/ActiveSprintLog.md` and `memory/logs/CHANGELOG.md` for `SPEC-2026-002`.

### Fixed (`SPEC-2026-001` & Release `v1.6.1`)
- **AC-04:** Aligned `skills/taste-rl-loop/SKILL.md` CLI examples (`-Domain`/`-Pattern`/`-Polarity`/`-Note`/`-RootDir` and `--domain`/`--pattern`/`--polarity`/`--note`/`--workspace`, including `0` Pivot) with `rules/06-taste-epistemic-protocol.md`.
- **AC-06:** Indexed `06-taste-epistemic-protocol.md` in `rules/AGENTS.md` without line bloat, extended `scripts/audit-code.ps1` to flag R-41 synthetic telemetry stamps in non-test source files, added `chapter_id` / `RAW-YYYY-NNN` uniqueness checks to `scripts/audit-memory.ps1`, resolved `CH-018`/`RAW-2026-001` ID collisions (`CH-019`, `RAW-2026-010_design_colorimetry_math.md`), synced `memory/tech-decisions.md`, root `CHANGELOG.md`, `README.md`, and `auc-v1.6.0-architecture-report.md`, and aligned `schemas/manifest*.schema.json` to SemVer (`anyOf` support for `plugin.json` and component registries).
- **Runtime Parity & Hygiene:** Compressed rules/skills budget, hardened hook workspace isolation, removed duplicate `scripts/data/**` and `scripts/hook-*.ps1`, updated `.gitignore`, and bumped SemVer to `1.6.1`.

## [1.6.0] - 2026-11-29
### Changed
- Rebranded plugin to **AUC — Antigravity Unified Core** (`antigravity-unified-core`).
- Designed brand-new high-precision SVG vector logo in `assets/logo.svg`.
- Bumped version to `1.6.0`.

### Fixed
- **AC-01:** Subagent auto-detection from transcript tail; isolated subagents from Lead sessions.
- **AC-02:** Migrated PreInvocation telemetry to official `systemMessage` contract and deduplicated per turn (0 spam).
- **AC-03:** Quoted argument stripping (`"\"...\""`) and negation validation in SPEC approval.
- **AC-04:** Removed `audit-restraint.mjs` from synchronous PostToolUse pipeline in `hooks.json`.
- **AC-05:** Prevented unsafe workspace memory brief injection; allowed read-only research subagents before Gate 0; added `read_file`/`view_file` to PreToolUse chain counting.
- Cleaned test state pollution and resolved sidecar crash-looping under Windows.

## [0.1.0] - 2026-11-10
### Added
- Initial project scaffolding with AntiGravity Docs-as-Code memory.