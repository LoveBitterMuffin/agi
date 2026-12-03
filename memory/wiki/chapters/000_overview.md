---
chapter_id: CH-000
version: 1.0.1
status: active
updated: 2026-12-03
---
# 000: System Overview

## 1. System Identity & Core Contracts
- **Plugin:** **AUC (`antigravity-unified-core`)** — full-cycle engineering core for Google Antigravity (`plugin.json` + `hooks.json`).
- **3-Tier Carpati Memory (`L0/L1/L2`):** `L0` active brief (`<=35` lines) compiled from `L2` SemVer wiki chapters (`memory/wiki/chapters/*.md`) anchored to immutable `L1` vault sources (`memory/raw/vault/RAW-YYYY-NNN_<slug>.md`).
- **Dual-Loop Alignment & Restraint:** Interactive Gate 0 (`ask_question`) and Gate 1 (`SPEC-YYYY-NNN.md` with `AC-*` matrix) paired with Ponytail 7-Rung Restraint (`<=150L` files, `<=30L` functions, R-41 anti-slop) and 24-agent SDLC dispatch (`invoke_subagent` / `swarm`).
- **Cross-Platform Verification:** 4-stage `harness/run-harness.mjs` (with `harness/run-harness.ps1` shim) and `hooks/gate-lifecycle.mjs` + `hooks/command-guard.mjs`.

## 2. Baseline Inventory & Audit Grounding
- Baseline inventory, CLI matrix, stress benchmark metrics, and parity findings are preserved in L1.
- See `memory/raw/vault/RAW-2026-001_stress-test-audit.md` lines 1-44.