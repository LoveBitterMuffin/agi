# AUC Runtime Scripts

## Python Entry Points

Use `python -B` when running or testing scripts to avoid leaving `__pycache__` artifacts in the plugin checkout.

### `validate_kit.py`

Self-validates the AUC plugin package: JSON contracts (`plugin.json`, `hooks.json`), strict SemVer frontmatter, agent/skill/script references, local Markdown links, memory index and topic contracts, Python AST syntax, and PowerShell BOM/ASCII hygiene.

```bash
python -B scripts/validate_kit.py
python -B scripts/validate_kit.py --json
```

### `component_registry.py`

Inspects `plugin.json`, `hooks.json`, `agents/*.md`, `skills/*/SKILL.md`, and `rules/*.md` to build deterministic registry metadata.

```bash
python -B scripts/component_registry.py
python -B scripts/component_registry.py --json
```

### `generate_manifest.py`

Builds or verifies deterministic `manifest.json` and `manifest.lock.json` registry artifacts from AUC component metadata. `--check` verifies in-memory construction (and checks generated files for drift when present; pass `--require-files` to enforce presence).

```bash
python -B scripts/generate_manifest.py --check
python -B scripts/generate_manifest.py <target-dir>
```

### `dependency_graph.py`

Builds or verifies `DEPENDENCY_GRAPH.md` from agent and skill dependencies (`--check` verifies in-memory generation and checks `DEPENDENCY_GRAPH.md` when present).

```bash
python -B scripts/dependency_graph.py --check
python -B scripts/dependency_graph.py <target-dir>
```

### `ui-search.py` & `scripts/engine/`

BM25 search and design-system generator backed by the root `data/` dataset (`scripts/engine/core.py` resolves `<plugin_root>/data` first, falling back to `.agents/data`).

```bash
python -B scripts/ui-search.py "SaaS dashboard" --max-results 1
```

### `checklist.py` & `verify_all.py`

Runs project validation checklists and verification suites (using `validation_runner.py`). URL checks are skipped when `--url` is omitted.

```bash
python -B scripts/checklist.py .
python -B scripts/verify_all.py . --no-runtime
```

### `session_manager.py` & `auto_preview.py`

Inspects project stack/file statistics (`session_manager.py status .`) and manages local preview servers (`auto_preview.py start|status|stop`).

## PowerShell & Node Automation

Lifecycle hooks live in `hooks/*.mjs` and are wired via `hooks.json` (legacy `hook-pre-tool.ps1` and `hook-stop.ps1` have been removed). Active helpers in `scripts/` include:

- **Memory & Spec:** `get-memory-brief.ps1`, `audit-memory.ps1`, `ingest.ps1`, `init-spec.ps1`, `sync-spec.ps1`, `release-audit.ps1`, `record-learning.ps1`, `sync-obsidian.ps1`, `self-heal.ps1`
- **Audits & Taste:** `audit-code.ps1`, `audit-restraint.ps1`, `audit-features.ps1`, `audit-ui.mjs`, `dom-audit-snippet.mjs`, `verify-ui.mjs`, `record-taste.ps1`, `record-taste.mjs`
- **Swarm & Workspace:** `assemble-swarm.ps1`, `dispatch-parallel.ps1`, `dispatch-relay.ps1`, `load-subagents.ps1`, `manage-worktree.ps1`, `run-pingpong.ps1`, `run-shielded.ps1`, `sync-workspace-core.mjs`, `teleport-router.ps1`, `triage-task.ps1`, `estimate-complexity.ps1`, `generate-prompt.ps1`, `generate-repo-map.ps1`

## Exit-Code Contract

- `0`: check passed or was not applicable
- `1`: findings met the configured failure threshold
- `2`: invalid command usage or missing input path

## Regression Tests

```bash
python -B -m pytest scripts/tests
python -B -m pytest scripts/engine/tests
node --test tests/auc-manifest.test.mjs tests/feature-parity.test.mjs
```
