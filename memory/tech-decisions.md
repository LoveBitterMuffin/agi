---
type: project
created: 2026-07-18
updated: 2026-12-03
---

# Technical Decisions

- **Strict SemVer Everywhere:** Both `plugin.json` (`1.7.0`) and wiki chapters (`memory/wiki/chapters/*.md`) use strict Semantic Versioning (`MAJOR.MINOR.PATCH`), replacing legacy CalVer conventions.
- **Authoritative Plugin Manifests:** `plugin.json` (`$schema` + Marketplace metadata) and `hooks.json` serve as the authoritative plugin and hook lifecycle manifests (replacing legacy `manifest.json` and `manifest.lock.json`).
- **Lead Tool-Chaining Default:** `ANTIGRAVITY_MAX_CHAIN_CALLS` defaults to `5` consecutive Lead tool calls in `hooks/tool-chain-state.mjs` and becomes unlimited when set to `ANTIGRAVITY_MAX_CHAIN_CALLS=unlimited`.
- **Carpati 3-Tier Memory Architecture (L0/L1/L2):** L0 clamped active context (`<=35` lines), L1 immutable raw vault (`memory/raw/vault/RAW-YYYY-NNN_<slug>.md`), and L2 compiled SemVer wiki chapters verified by `scripts/audit-memory.ps1`.
- **Cross-Platform Test Harness:** `harness/run-harness.mjs` (with `harness/run-harness.ps1` shim) provides universal multi-stack verification across Node.js, Python, Rust, and Go.
