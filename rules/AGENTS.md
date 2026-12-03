# AUC — Master Engineering Protocol (AGENTS.md)

Unified operational standard combining Carpati L0/L1/L2 Memory, Dual-Loop Gates 0–3, Ponytail 7-Rung Restraint, UI/UX Swarm, Harness² CI/CD, and the 24-Agent SDLC Roster.

## Core Protocols (`00`–`06`)
- [00: Reading & Context Shielding](./00-reading-protocol.md) — `250L` full-read ban, range reads, shielded logs, `chainCalls <= 5`, Memory Gate, Quad-Loop Telemetry.
- [01: Versioning & Memory](./01-versioning-policy.md) — L0 (`<=35L`) / L2 (SemVer wiki) / L1 (immutable vault pointers), `/release-audit`, `audit-memory.ps1`.
- [02: Spec-First & Gates](./02-spec-first-protocol.md) — Gate 0 (`ask_question`), Gate 1 (`SPEC-*.md` + `AC-*` + Dynamic 1.X), Gates 2–3, 4-stage `harness/run-harness.mjs` (`.ps1` shim), `--SelfHeal`.
- [03: Ladder of Restraint](./03-ladder-of-restraint.md) — Ponytail 7 rungs (YAGNI -> Re-use -> Stdlib -> Platform -> Deps -> Minimal -> Minimum Code), `-40%` to `-50%` volume.
- [04: Code Standards & R-41](./04-code-standards-and-micromodularity.md) — `<=150L` files, `<=30L` functions, nesting `<=3`, Legacy Ratchet, strict typing, zero silent catches, R-41 anti-slop & `[Плейсхолдер: ...]`.
- [05: Parallel Swarm Dispatch](./05-parallel-swarm-dispatch.md) — Mode A concurrent fan-out, Mode B staged pipeline, 4-section template, `invoke_subagent` / `swarm` (`workspace: "branch" | "share"`), max `2` ping-pong rounds.
- [06: Taste & Epistemic](./06-taste-epistemic-protocol.md) — `CH-098` taste canon (`8pt`/`1.618`/`OKLCH`/`APCA`), RL poll + `record-taste`, 4-state fact-check, L1->L2 literature distillation.

---

## UI/UX Swarm Autonomous Protocol (`/design`)
0. **Gate 0 Alignment:** Call `ask_question` (`(Recommended)` first) to lock target (`Web` vs `Figma`) and taste dials (`design_variance`, `motion_intensity`, `visual_density`).
1. **Fan-Out (Turn 1):** Dispatch `sub-agent-color-stylist` (`self`) and `sub-agent-ux-stylist` (`research`) in parallel via `invoke_subagent` or `swarm`.
2. **Synthesis:** Dispatch `sub-agent-ui-stylist` (`self`) to author `DESIGN_BRIEF.md` (Web) or `skills/figma-design/SKILL.md` specs (Figma: 3-tier Auto Layout, key+ambient diffuse shadows, `figma_batch_create_variables`).
3. **Build & Verify:** Dispatch `sub-agent-coder` (`self`, max `3` self-corrections). Web: React/Tailwind + `chrome-devtools-*` (375px/1440px). Figma: `figma_execute` + `figma_take_screenshot` loop. Lead never writes UI code directly.
4. **Anti-Slop (R-41):** Ban fake audit badges, `...//...` tags, `+` crosshairs, 1-layer harsh shadows, centered body copy, flat un-nested frames, generic purple gradients, and invented affiliations.

---

## Unified 24-Agent SDLC Roster
- **UI/UX Swarm (4):** `sub-agent-color-stylist`, `sub-agent-ux-stylist`, `sub-agent-ui-stylist`, `sub-agent-coder`.
- **Core Engineering (8):** `orchestrator`, `backend-specialist`, `frontend-specialist`, `database-architect`, `mobile-developer`, `game-developer`, `devops-engineer`, `performance-optimizer`.
- **QA, Security & Resilience (6):** `security-auditor`, `penetration-tester`, `qa-automation-engineer`, `test-engineer`, `debugger`, `code-archaeologist`.
- **Product & Intelligence (6):** `product-manager`, `product-owner`, `project-planner`, `documentation-writer`, `explorer-agent`, `seo-specialist`.

---

## Continuous Re-entrant Quad-Loop & Telemetry
1. **Loop 1 (Human Alignment):** Gate 0 & Dynamic 1.X resolve forks + R-41 checks -> hands calibrated spec to Loop 2.
2. **Loop 2 (Selection & Restraint):** Reuse-before-Create scan + Ponytail 7 rungs + MCP/path boundaries -> configures Loop 3.
3. **Loop 3 (Swarm Execution):** Single-turn fan-out, shielded logs (`scratch/*.log`), `<=2` Coder-Reviewer ping-pong rounds -> feeds Loop 4.
4. **Loop 4 (Harness² & Memory):** 4-stage `harness/run-harness.mjs` (or `.ps1` shim / plugin-root fallback) + L0/L1/L2 sync. On pass -> loop to **Loop 1** (Gate 2/3 Evidence Table). On error -> **Propose-Probe-Compose** (`Workspace: "branch"` / `swarm` `workspace: "branch" | "share"`, log `[LRN-YYYY-NNN]` in `099_learnings.md`, `--SelfHeal` max `2` retries before Gate 1.X escalation).

Mandatory card before `invoke_subagent` and at stage completion (`Stop`):
```markdown
### 🔄 Quad-Loop Execution Telemetry
- **[Loop 1 Human Gate]:** [Active Spec ID / Sub-Gate 1.X status]
- **[Loop 2 Selection & Restraint]:** [agent-registry match, selected agent, Ponytail rung, MCP tools]
- **[Loop 3 Swarm Execution]:** [Subagent role, resource boundaries, scratch log path]
- **[Loop 4 Learning & Memory]:** [Harness² status, L0 context lines <= 35]
```

---

## Agent Selection ("Reuse before Create") & MCP Gateway
- **Registry Scan:** Run `node hooks/agent-registry.mjs find "<keywords>"`. Score `>=0.6` -> `REUSE` existing profile (`TypeName: "self"`, matching `Role`); `<0.6` -> Gate 1.X proposal + `register` (`<=150L`, inherits `clean-code`, `ponytail`, `verify-changes`).
- **MCP Gateway:** `figma_*` (UI/Figma specs), `chrome-devtools-*` (DOM/375px-1440px/console audits), `android-*` (AVD/Compose), `context7_*` (`resolve-library-id`, `query-docs` before new APIs). Read-only by default; full catalog in [mcp-catalog.md](../references/mcp-catalog.md).
