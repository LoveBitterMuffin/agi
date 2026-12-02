# RAW-2026-001: Baseline Stress-Test & Documentation Parity Audit

- **Date:** 2026-11-28T19:42:26Z
- **Target:** `antigravity-unified-core` (`AUC v1.5.0`)
- **Sources:** `baseline_cli_metrics.json`, `baseline_stress_metrics.json`, static workspace audit

## 1. System Inventory & CLI/Test Suite Baseline
- **Plugin Manifest:** `plugin.json` (`name: agi`, `version: 1.5.0`), `hooks.json` (`agi`), `agents/` = 24, `skills/` = 67.
- **Registry Check (`agent-registry.mjs find "stress test dialogue security"`):** top match `orchestrator` (0.5), `penetration-tester` (0.5) -> `CREATE_OR_ESCALATE` (`NO_SUITABLE_AGENT_FOUND`, threshold 0.6).
- **Test Suites:**
  - `node --test tests/*.test.mjs`: exitCode 1 — 45 tests (44 passed, 1 failed: `AC-01: inspectTurnTranscript fails open and slices 256KB tail by latest USER_INPUT`).
  - `python_unittest_toolkit`: exitCode 0 — 17/17 passed.
  - `python_unittest_engine`: exitCode 0 — 146/150 passed, 4 skipped.
  - `pytest_engine`: exitCode 0 — 150 passed, 27 skipped (177 total).
  - `pytest_toolkit`: exitCode 0 — 17/17 passed.
  - `harness/run-harness.ps1 -Fast`: exitCode 1 (Stage 3 `node_test` failed on the 1 failing Node test).
- **Polyglot Harness Detection:** `node_only` (exit 0), `python_only` (exit 0), `node_plus_python` (exit 0, runs first stack `pytest_full` only), `rust_cargo` (exit 1, `cargo` absent), `go_module` (exit 0).
- **CLI Matrix (25/31 passed, 6 failed):**
  - `sync-spec.ps1` (exit 1: `IsPathRooted` ArgumentException)
  - `generate_manifest.py --check` (exit 1: missing `VERSION`)
  - `dependency_graph.py --check` (exit 1: missing `VERSION`)
  - `checklist.py . --skip-runtime` (exit 1: `P1 Code Quality / Type Coverage`, 7/8 passed)
  - `verify_all.py . --no-runtime` (exit 1: `P1 Code Quality / Type Coverage`, 14/15 passed)
  - `auto_preview.py start` (exit 1: `NameError: name 'shutil' is not defined`)

## 2. Stress Benchmark Summary (`baseline_stress_metrics.json`)
- **Dialogue & Dual-Loop Gates (11/30 passed, 19 failed; p50=62.55ms, p95=169.94ms):**
  - 7 false positives (`D06, D04b, D07b, D11a, D11c, D13a, D13c`): `view_file` `AbsolutePath` ignored (`D07b` triggered Memory Gate instead of Gate 0); `tests/apca.test.mjs` flagged as source mutation/R-41 slop (`D13a`, `D13c`); empty error `{}` counted as incident (`D11c`); `memoryAudited` (`D11a`) and spec approval (`D06`) false positives; mutating subagent check (`D04b`).
  - 12 false negatives (`D02, D07a, D03, D05, D08b, D08c, D08d, D09, D10, D11b, D12a, D12b`): `view_file` `hasMemoryRead=false` (`D07a`); spec approval & Gate 0/1 tracking gaps (`D02, D03, D05, D10`); micro-modularity/slop bypasses (`D08b..D09`); string `exitCode: "1"` missed (`D11b`); Quad-Loop card (`D12a`) and Gate 3 Stop (`D12b`) fail open after 1-2 retries.
  - Runtime observation: subagent conversation `6023d225-1fd8-4f08-842b-a936fb5262d7` was not registered in `subagentConversations` and lacked `isSubagent`/`parentConversationId` in `PreToolUse`, triggering Lead `Gate 0 Required` on non-memory `edit_file` calls.
- **Security Command Guard (2/13 passed, 11 failed; p50=0.06ms, p95=1.71ms):**
  - 1 false positive (`S07b`): quoted string containing `; rm -rf /` blocked as `unix-root-delete`.
  - 10 false negatives (`S01, S02, S03a, S03b, S04a, S04b, S05a, S05b, S06, S08`): nested `cmd /c` around `EncodedCommand`, `-ec` flag, Base64 `irm | iex` and `~/.ssh/id_rsa`, PowerShell `rm` alias and combined `/s/q` flags on drive root, `node -p` and Windows `py -c`, `curl | python3`, and subprocess `rd /s/q C:\`.
- **Restraint Linter (`audit-restraint.mjs`, 1/8 passed, 7 failed; p50=0.17ms, p95=0.33ms):**
  - 3 false positives (`R02b, R03, R05`): regex `/\{/` and multiline template `{` unbalanced braces; JSX 2/6-space line inside 4-space file.
  - 4 false negatives (`R01, R04a, R04b, R06`): TS typed arrow `(): Foo => {`, Python multiline `def`, Python col-0 docstring, `.ps1` skipped by `scanDir`.
- **Concurrency Lock Stress (`fs-atomic.mjs`):**
  - 10/10 workers, 250/250 ops ok, 0 lost updates, 0 timeouts, 0 fs errors, `lockLeftover: false`, wall=791.23ms, op p95=3.28ms.

## 3. Agent, Skill, Rule, Doc & Memory Parity Findings
- **Agents (`agents/*.md`):** `sub_agent_color_stylist.md`, `sub_agent_ux_stylist.md`, `sub_agent_ui_stylist.md`, `project-planner.md` missing `run_command`/`call_mcp_tool` in `tools:` frontmatter; `sub_agent_ui_stylist.md:57` bans terminal shell commands while mandating `ui-search.py`; `project-planner.md` references legacy `CODEBASE.md` and `Claude Write tool`; `security-auditor.md:65` references non-existent `scripts/security_scan.py` instead of `skills/vulnerability-scanner/scripts/security_scan.py`; all 24 agents contain `handwriting_system/src` leftovers.
- **Skills & References:** `skills/orchestrate/SKILL.md:90` lists `20 total` agents instead of `24`; `skills/design-spec/SKILL.md:23` references missing `.agents/rules/design-rules.md`; `skills/release-audit/SKILL.md` and `skills/wiki-brief/SKILL.md` contain `handwriting_system/src/`; `references/mcp-catalog.md` lists ghost agents (`product-designer`, `codebase-scout`) and outdated Figma tool names (`get_design_context`, `use_figma`, `create_new_file`, `generate_diagram`, `get_code_connect_map`).
- **Rules & Docs:** `rules/00..05` and `rules/AGENTS.md` contain `handwriting_system/src`; `rules/02-spec-first-protocol.md:64` references ghost `defect-fixer`; `rules/04` omits `hooks/audit-restraint.mjs`; `rules/AGENTS.md:158,161` uses `hooks/agent-registry.mjs` instead of `.agents/hooks/agent-registry.mjs`; `CHANGELOG.md` and `README.md` misrepresent `ANTIGRAVITY_MAX_CHAIN_CALLS` (defaults to `5`, unlimited only when set to `unlimited`) and `CHANGELOG.md:24` references dead `hooks/tool-chain-hooks.mjs`.
- **Carpati Memory:** `MEMORY.md`, `project-conventions.md`, `tech-decisions.md` referenced legacy AG Kit, CalVer, and `manifest.json` instead of `AUC v1.5.0` SemVer, `plugin.json`, and `hooks.json`; `MOC.md` and `Index.md` did not link all memory files.
