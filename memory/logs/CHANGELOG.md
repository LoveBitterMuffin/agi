# Changelog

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