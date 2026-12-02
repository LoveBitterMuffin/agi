---
trigger: always_on
description: Semantic versioning policy, chapter synchronization, and release audit standards.
---

# 01: Versioning & Documentation Policy

## 1. Three-Tier Carpati Memory (L0 / L1 / L2)
- **L0 Runtime Working Cache (`MEMORY.md` / `memory/logs/ActiveSprintLog.md`):** Ultra-compact (`<=35` lines) active sprint state, constraints, and invariants compiled from L2. Never holds raw transcripts.
- **L2 Compiled Wiki (`memory/wiki/chapters/*.md`):** Synthesized domain contracts and architectural rules with SemVer frontmatter (`version: MAJOR.MINOR.PATCH`, `status`) and lossless L1 pointers.
- **L1 Raw Vault (`memory/raw/vault/RAW-YYYY-NNN_<slug>.md`):** Immutable ground truth (specs, transcripts, logs, excerpts).
- **Traceability Flow:** Intake flows `L1 -> L2 -> L0`; pointers reference upstream (`L0 -> L2 -> L1: lines X-Y`).

## 2. Semantic Versioning (SemVer)
- **MAJOR:** Breaking architectural shift, module deprecation, or redesigned core contract.
- **MINOR:** New feature, subsystem capability, or expanded public interface.
- **PATCH:** Bugfix, doc clarification, or pointer adjustment.

## 3. Synchronization & Release Audits (`/release-audit`)
- Code changes in auto-detected source roots (`src/`, `handwriting_system/src/`, `app/`, `lib/`, `packages/*/src/`) must pair with updates to `memory/wiki/chapters/*.md` and vault pointers (`See memory/raw/vault/RAW-YYYY-NNN_<slug>.md lines X-Y`).
- Before completing a release:
  1. Verify `git diff` against wiki chapters and bump SemVer.
  2. Sync `memory/Index.md`, `memory/MOC.md`, and `memory/logs/CHANGELOG.md`.
  3. Compact `memory/logs/ActiveSprintLog.md` if `>180` lines.
  4. Validate integrity via `.agents/scripts/audit-memory.ps1` (fallback: plugin `scripts/audit-memory.ps1` if `.agents/` is absent).
