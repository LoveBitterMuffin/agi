---
trigger: always_on
description: The 7-Rung Ladder of Restraint (Ponytail Pattern) for eliminating AI over-engineering and code bloat.
---

# 03: The Ladder of Restraint & Anti-Bloat Protocol (Ponytail)

*"The best code is the code you never wrote. Lazy about the solution, never about reading."*

Before writing or modifying code in source roots (`src/**`, `handwriting_system/src/**`, `app/**`, `lib/**`) or `.agents/**`, stop at the lowest rung of the **7-Rung Ladder of Restraint** that solves the problem:

1. **Rung 1 (YAGNI):** Reject speculative features, premature abstractions, and unneeded layers.
2. **Rung 2 (Re-use):** Search existing codebase symbols/AST before creating anything new.
3. **Rung 3 (Stdlib):** Prefer runtime built-ins (`crypto.randomUUID`, `structuredClone`, `URL`, `path`) over custom helpers.
4. **Rung 4 (Platform):** Use native OS/shell/runtime capabilities over external wrappers.
5. **Rung 5 (Dependencies):** Use already-installed packages before adding dependencies (never add a package for `<10` lines of stdlib code).
6. **Rung 6 (Minimal Expression):** Express logic in a single pure function or concise pipeline (`<=30` lines).
7. **Rung 7 (Minimum Code):** Write only the minimum code satisfying the spec + at least `1` machine-checked test.

## Non-Negotiable Safety Bounds
- **Restraint ≠ Negligence:** Never skip security checks, sanitization, rate limits, timeouts, or error handling.
- **Test Mandate:** Any branch, loop, parser, money, or access-control logic MUST have a machine-checked test.
- **Volume Target:** Aim for `-40%` to `-50%` code volume vs. naive boilerplate.
