---
trigger: always_on
description: Strict Code Standards, Micro-Modularity Law, and Anti-Slop Code Hygiene Protocol.
---

# 04: Code Standards, Micro-Modularity Law & Anti-Slop Protocol

## 1. Micro-Modularity Law (Source Roots: `src/**`, `handwriting_system/src/**`, `app/**`, `lib/**`)
- **File Ceiling:** New code files (`.ts`, `.js`, `.py`, `.vue`, `.html`) MUST NOT exceed **150 lines** (consider splitting at `100`).
- **Function & Nesting Caps:** Functions/methods `<=30` lines; cognitive nesting `<=3` levels (flatten with early returns / guard clauses).
- **Legacy Ratchet Rule:** When editing legacy files `>150` lines, extract new features into adjacent micro-modules; legacy files must never grow.

## 2. Anti-Slop Hygiene & Rule R-41
- **Code Comments:** Explain non-obvious **WHY** (math invariants, concurrency locks), never **WHAT**. Ban tautological comments, commented-out dead code, and in-code `TODO`/`FIXME` (track requirements in `SPEC-YYYY-NNN`).
- **Synthetic Telemetry & Hallucination Ban (R-41):** Never emit fake UI audit badges (`APCA AAA PASS`, `WCAG 2.2 AAA PASS`, `APCA Lc 94.0`), status pulses (`STATUS // NODE-PULSE`), fake version stamps (`v2.4.0 // SPEC`, `HEX-AERO-DS // v2.4.0`), slash tags (`...//...`), corner crosshairs (`+`), pseudo-code labels (`CARD // CHAMFER-16`), or fabricated institutional claims/affiliations.
- **Mandatory Placeholders:** Use `[Плейсхолдер: ...]` for missing copy or data not verified in `src/data/` or `data/`.

## 3. Typing, Resilience & Testing
- **Strict Contracts:** TypeScript `noImplicitAny` with explicit return types and typed config objects for `>3` args; Python PEP 484/585/604 type hints and `@dataclass(frozen=True)` instead of untyped `*args, **kwargs`.
- **Zero Silent Failures:** Never write empty `catch`/`except` blocks; handle, log with entity/reason context, or rethrow typed errors. Set explicit timeouts on all network, subprocess, IPC, and DB calls.
- **TDD & Verification:** Logic with branches, loops, parsers, money, or auth requires `>=1` isolated machine-checked unit test (`<200ms`). Verified by `audit-code.ps1`, `audit-restraint.ps1`, and `run-harness.ps1`.
