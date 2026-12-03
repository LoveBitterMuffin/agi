---
type: project
created: 2026-05-25
updated: 2026-12-03
---

# Project Conventions

## Git Workflow
- Always create a new dedicated branch for major code changes.
- Branch name format should follow: `feature/[task-slug]` or `fix/[bug-slug]`.

## Supported Platform & Branding (AUC v1.7.0)
- **AUC** (`antigravity-unified-core`) is an engineering plugin for **Google Antigravity** (and Gemini CLI compatible agent setups), packaged via `plugin.json` and `hooks.json`.
- Do not claim compatibility with unrelated coding assistants unless the user explicitly expands scope.
- Copy on the website, docs, FAQ, README, and CHANGELOG should describe AUC v1.7.0 accurately, including `ANTIGRAVITY_MAX_CHAIN_CALLS` (default `5`, `unlimited` when explicitly set).

## Security Standards & Command Validation
- **UTF-16LE Base64 Security Decoder**: Pre-execution hooks (`hooks/validate-tool-call.mjs` + `hooks/command-guard.mjs`) intercept PowerShell Base64 encoded execution flags (`-EncodedCommand`, `-enc`, `-e`). Payloads are decoded from UTF-16LE and validated against destructive command rules.
- **Interpreter Root Protection**: Prohibit arbitrary execution scripts in `node -e`/`node --eval` and `python -c` that attempt to delete or alter filesystem drive roots (`C:\`, `D:\`, `E:\`, `/`).

## Universal Multi-Stack Test Harness
- The test harness (`harness/run-harness.mjs` and `harness/run-harness.ps1` shim) must remain platform- and project-agnostic with zero hardcoded legacy paths.
- **Multi-Stack Auto-Detection Order**:
  1. **Python**: Detects `pytest.ini`, `pyproject.toml`, or `tests/*.py` -> executes `pytest`.
  2. **Node.js**: Detects `package.json` (`npm test`) or `*.test.mjs` (`node --test tests/*.test.mjs`).
  3. **Rust**: Detects `Cargo.toml` -> executes `cargo test`.
  4. **Go**: Detects `go.mod` -> executes `go test ./...`.
