---
trigger: always_on
description: Dual-Loop Decision Pipeline, Spec-First protocol, Human Alignment Gates, and Embedded CI/CD.
---

# 02: Dual-Loop Decision Pipeline & Spec-First Protocol

## 1. Dual-Loop Architecture & Alignment Gates (0–3)
The system pairs **Loop 1 (Human Alignment)** with **Loop 2 (Embedded CI/CD & Verification)**:

- **Gate 0 — Interactive Pre-Selection:** Mandatory BEFORE spec drafting or coding on any new feature, redesign, refactor, or multi-step task. Call `ask_question` with `2–4` options (`options[0]` prefixed `(Recommended)`, no manual numbering, no `"Other"`, no `"select all that apply"`). Exempt: pure Q&A or 1-line typo fixes (`<=120` chars).
- **Gate 1 — Formal Spec (`SPEC-YYYY-NNN.md`) & Dynamic Gate 1.X:** No Spec = No Code in source roots (`src/**`, `app/**`, `lib/**`). Never assume architectural, UX, performance, or integration choices — resolve forks via `ask_question` (Sub-Gate 1.X). Spec MUST contain testable `AC-01`, `AC-02` criteria and `ArtifactMetadata.RequestFeedback: true`. Wait for user approval (`Proceed`) before mutating code.
- **Gate 2 — Milestone Demo:** For composite tasks (`>=3` components or UI layouts), pause at structural milestones to verify diffs, DOM previews, or contrast before scripting.
- **Gate 3 — Proof of Verification:** Before claiming completion after code mutations, run `audit-memory.ps1` and present the **Acceptance Criteria Evidence Table**:
  `| Criterion ID | Requirement Description | Verification Evidence | Status |` (`AC-01`.. with `PASSED`/`FAILED`).

## 2. Programmatic Hook Gates & 4-Stage Harness
- **Lead-Only Enforcement:** `PreToolUse` enforces Memory Gate, Gate 0 (before `invoke_subagent` and non-trivial edits; read-only scouts exempt after Gate 0), and Gate 1 (before source/test/script edits or mutating subagents). Active subagents are isolated from Lead gates.
- **4-Stage Harness (`.agents/harness/run-harness.mjs` or plugin `harness/run-harness.mjs`, with `.ps1` shim fallback):**
  1. *Stage 1:* Memory integrity (`audit-memory.ps1`).
  2. *Stage 2:* Micro-modularity & anti-slop (`audit-code.ps1`, `audit-restraint.ps1`).
  3. *Stage 3:* Subsystem test suites.
  4. *Stage 4:* Doc drift & reviewer ping-pong (`run-pingpong.ps1`, `release-audit.ps1`).
- **Self-Healing (`--SelfHeal`) & Pre-Commit:** `self-heal.ps1` fixes SemVer/pointer drift; test failures dispatch `Role: "defect-fixer"` (`invoke_subagent` `Workspace: "branch"`, max `2` retries) before escalating. `.git/hooks/pre-commit` enforces a passing harness.
