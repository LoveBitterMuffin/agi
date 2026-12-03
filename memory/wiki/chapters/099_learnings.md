---
chapter_id: CH-099
version: 1.0.1
status: active
updated: 2026-12-03
---
# 099: System Learnings & Known Pitfalls

## 1. Architectural Invariants
1. Do not accumulate tool calls in main thread; delegate tasks modifying >=2 files to subagents (`invoke_subagent` / `swarm`).
2. Always execute Gate 0 `ask_question` before drafting specifications or coding.

## 2. Recorded Learnings

### [LRN-2026-001] Phase 1 Security & Reliability Audit Invariants
- **Date / Trigger:** 2026-12-03 / `SPEC-2026-004` (`RAW-2026-001` baseline audit remediation)
- **Root Cause:** Unwrapped shell/Base64 payloads (`cmd /c`, `-ec`, `node -p`, `py -c`), unisolated Lead/subagent transcript state, and non-atomic state writes caused false positives/negatives in gate enforcement and command guarding (See `memory/raw/vault/RAW-2026-001_stress-test-audit.md` lines 26-38).
- **Anti-Pattern:** Relying on flat regex over raw commands, ignoring quoted literals, or writing shared hook state without exclusive lockfiles.
- **Deterministic Invariant:** Unwrap nested shells and UTF-16LE Base64 payloads in `hooks/command-guard.mjs` before matching drive-root deletion or download-exec patterns; serialize hook state mutations via `hooks/fs-atomic.mjs` (`wx` lockfile + stale-lock recovery); isolate subagents from Lead chain/gate counters and enforce strict manifest/memory parity.
- **Verification Evidence:** Verified via `agy plugin validate --strict .`, `scripts/audit-memory.ps1`, and `node --test tests/*.test.mjs`.

### [LRN-2026-002] Live-Hook Parallel `write_file` Batching Deadlock
- **Date / Trigger:** 2026-12-03 / Phase 5 audit refactoring when dispatching parallel `write_file` calls for a new helper module and its consumer module in a single turn
- **Root Cause:** `hooks/audit-restraint.mjs` (PreToolUse) rejected a helper module (`>150L` or nesting violation) while the parallel `write_file` for its consumer succeeded, leaving a consumer referencing a non-existent helper on disk and breaking subsequent hook/script imports.
- **Anti-Pattern:** Batching dependent helper + consumer `write_file` calls in parallel when PreToolUse quality hooks can selectively deny individual writes.
- **Deterministic Invariant:** Always write and validate standalone helper modules sequentially first (confirming `audit-restraint.mjs` allow / `<=150L` / `<=3` nesting) before writing consumer modules that import them.
- **Verification Evidence:** Verified via `hooks/audit-restraint.mjs` PreToolUse enforcement and `node --test tests/*.test.mjs`.

## 3. Template for Logging New Learnings
```markdown
### [LRN-YYYY-NNN] <Short Descriptive Title>
- **Date / Trigger:** YYYY-MM-DD / <Command, Test, or Spec Context>
- **Root Cause:** <Technical mechanism of the failure with file/line refs>
- **Anti-Pattern:** <What failed and must be avoided>
- **Deterministic Invariant:** <Concrete, verifiable rule preventing recurrence>
- **Verification Evidence:** <Shielded test command and pass proof>
```