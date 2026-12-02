---
trigger: always_on
description: Context hygiene, terminal output shielding, subagent firewalls, and file reading restrictions.
---

# 00: Reading Protocol, Context Shielding & Anti-Bloat Defense

## 1. File Inspection & Range Reading
- **Full-Read Ban:** Never full-read source files (`src/**`, `handwriting_system/src/**`, `app/**`, `lib/**`), `memory/raw/**`, or large docs exceeding **250 lines**. (`SKILL.md` and short rule/config files `<=250` lines may be read directly.)
- **Locate Before Reading:** Search symbols/call sites first with `run_command` (`rg -n`, `Select-String`, or `grep -rn`), then use targeted `read_file` (`StartLine` / `EndLine`).

## 2. Terminal Output Shielding (Log Clamping)
- **Zero Console Dumps:** Redirect verbose commands (`npm test`, `pytest`, builds, recursive scans) to `scratch/<cmd>.log` or run via `.agents/scripts/run-shielded.ps1` (fallback: plugin root `scripts/run-shielded.ps1` if `.agents/` is absent).
- **High-Signal Return:** Return strictly exit code, duration, and a concise summary or `<=15`-line error slice.

## 3. Subagent-First Doctrine & Episodic Firewalls
- **Lead Orchestrator Boundary:** Lead orchestrates, never labors. Delegate coding, multi-file edits (`>=2` files), exploration, and tests via `invoke_subagent` (`TypeName: "self"` with `Role`, or `"research"`).
- **Tool-Chaining Bound:** Lead MUST NOT exceed `5` sequential tool calls without delegating or reporting; keep parent context `<15,000` tokens via episodic subagent disposal (`<=15`-line return summaries).

## 4. Memory Gate & Quad-Loop Telemetry
- **Carpati Memory Gate:** `SessionStart` auto-initializes `memory/` and injects an L0 brief (`<=35` lines). Before edits or `invoke_subagent`, run `.agents/scripts/get-memory-brief.ps1` (or plugin `scripts/get-memory-brief.ps1`) or range-read [ActiveSprintLog](file:///./memory/logs/ActiveSprintLog.md), [Index](file:///./memory/Index.md), [MOC](file:///./memory/MOC.md), and [CHANGELOG](file:///./memory/logs/CHANGELOG.md).
- **Quad-Loop Telemetry Gate:** Before `invoke_subagent` and at stage completion (`Stop`), print `### 🔄 Quad-Loop Execution Telemetry` with all 4 markers (`[Loop 1`, `[Loop 2`, `[Loop 3`, `[Loop 4`) — enforced by `hooks/quad-loop-guard.mjs`.
