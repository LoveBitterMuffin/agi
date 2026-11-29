---
type: project
created: 2026-07-18
updated: 2026-11-28
---

# Technical Decisions

- **Strict SemVer Everywhere:** Both `plugin.json` (`1.5.0`) and wiki chapters (`memory/wiki/chapters/*.md`) use strict Semantic Versioning (`MAJOR.MINOR.PATCH`), replacing legacy CalVer conventions.
- **Authoritative Plugin Manifests:** `plugin.json` and `hooks.json` serve as the authoritative plugin and hook lifecycle manifests (replacing legacy `manifest.json` and `manifest.lock.json`).
- **Lead Tool-Chaining Default:** `ANTIGRAVITY_MAX_CHAIN_CALLS` defaults to `5` consecutive Lead tool calls in `hooks/tool-chain-state.mjs` and becomes unlimited when set to `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited`.
- **Carpati 2-Layer Memory Architecture:** L0 clamped active context (`<=35` lines), L1 immutable raw vault (`memory/raw/vault/RAW-YYYY-NNN_<slug>.md`), and L2 compiled SemVer wiki chapters verified by `scripts/audit-memory.ps1`.
