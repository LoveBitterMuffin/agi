---
trigger: always_on
description: Parallel Swarm Fan-Out / Fan-In Protocol for Disjoint Multi-Agent Task Decomposition.
---

# 05: Parallel Swarm Fan-Out & Disjoint Subagent Dispatch Protocol

*"Lead is an orchestrator, not a laborer. Dispatch independent domains in parallel."*

## 1. Execution Topologies & Runtime Mechanics
- **Mode A — Concurrent Fan-Out:** For `>=2` disjoint subsystems, batch all `invoke_subagent` calls in a **single response turn** (never serialize independent workers across turns).
- **Mode B — Staged Pipeline:** For producer-consumer dependencies (e.g., Contracts -> Services -> E2E QA), run Stage 1, stop and await reactive wakeup (never poll), then pass concrete artifacts to Stage 2.
- **Runtime Resolution:** Use `TypeName: "self"` (with specialized `Role`) for mutating/command workers, `TypeName: "research"` for read-only exploration, or native `swarm` (`action: "add"`) for coordinated multi-worker runs.
- **Isolation & Bounds:** Use `Workspace: "branch"` (for `invoke_subagent`) or `workspace: "branch" | "share"` (for `swarm`) on mutating workers; enforce zero path overlap across parallel writers; Lead `chainCalls <= 5` without delegating.

## 2. Standardized 4-Section Dispatch Template
Every worker prompt MUST include:
1. **Role & Objective:** Precise worker title and scope.
2. **Resource Boundaries:** Exact allowed/prohibited paths and `<250`-line range-read enforcement (`00-reading-protocol.md`).
3. **Action Checklist:** Ordered steps adhering to Rule 04 (`<=150L`, no slop) and shielded execution (`run-shielded.ps1`).
4. **Expected Deliverable:** `<=15`-line summary (`Status`, `Files Modified/Created`, `Verification Proof` with exit code/duration).

## 3. Pre-Flight Gates & Fan-In Synthesis
- **Pre-Flight:** Before `invoke_subagent`, satisfy Memory Gate + Gate 0 (plus Gate 1 for mutating workers; read-only scouts exempt after Gate 0) and print `### 🔄 Quad-Loop Execution Telemetry` (`[Loop 1`..`[Loop 4`).
- **Synthesis:** Await reactive wakeups, verify `SUCCESS` and zero file collisions, cap `Coder ↔ Reviewer` ping-pong at `2` rounds (escalate deadlocks via Gate 1.X), and run `harness/run-harness.mjs` (or `.ps1` shim) before committing.
