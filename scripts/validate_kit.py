#!/usr/bin/env python3
"""Self-validate an Antigravity plugin installation."""
from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import unquote

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

from component_registry import is_semver, normalize_list
from frontmatter_utils import extract_frontmatter_raw, fallback_frontmatter


@dataclass
class Finding:
    severity: str
    code: str
    file: str
    line: int
    message: str


REQUIRED_FIELDS = {
    "agent": {"name", "description", "tools", "skills"},
    "skill": {"name", "description"},
    "rule": {"trigger", "description"},
}
REQUIRED_DIRS = ("agents", "skills", "rules", "scripts", "templates", "harness")
SKIP_PARTS = {"__pycache__", "node_modules", ".git"}


def add(
    findings: list[Finding],
    severity: str,
    code: str,
    path: Path,
    message: str,
    line: int = 1,
) -> None:
    findings.append(Finding(severity, code, path.as_posix(), line, message))


def _iter_files(root: Path, pattern: str) -> list[Path]:
    return [
        path
        for path in sorted(root.rglob(pattern))
        if not any(part in SKIP_PARTS for part in path.parts)
    ]


def extract_frontmatter(path: Path) -> tuple[str | None, int]:
    return extract_frontmatter_raw(path), 1


def parse_frontmatter(path: Path, rel: Path, findings: list[Finding]) -> dict[str, object] | None:
    raw, _ = extract_frontmatter(path)
    if raw is None:
        add(findings, "error", "frontmatter.missing", rel, "Missing or unterminated YAML frontmatter")
        return None
    if yaml is None:
        return fallback_frontmatter(raw)
    try:
        data = yaml.safe_load(raw)
    except Exception as exc:
        line = int(getattr(getattr(exc, "problem_mark", None), "line", 0)) + 2
        add(findings, "error", "frontmatter.invalid_yaml", rel, str(exc), line)
        return None
    if not isinstance(data, dict):
        add(findings, "error", "frontmatter.not_mapping", rel, "Frontmatter must be a YAML mapping")
        return None
    return data


def validate_json(root: Path, findings: list[Finding]) -> None:
    for path in _iter_files(root, "*.json"):
        try:
            json.loads(path.read_text("utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            line = int(getattr(exc, "lineno", 1))
            add(findings, "error", "json.invalid", path.relative_to(root), str(exc), line)


def validate_plugin_manifest(root: Path, findings: list[Finding]) -> None:
    manifest_path = root / "plugin.json"
    if not manifest_path.is_file():
        add(findings, "error", "plugin.missing", Path("plugin.json"), "plugin.json is missing")
        return
    try:
        data = json.loads(manifest_path.read_text("utf-8"))
    except (OSError, json.JSONDecodeError):
        return
    for key in ("name", "displayName", "version", "description", "logo"):
        if not data.get(key):
            add(findings, "error", "plugin.required_field", Path("plugin.json"), f"Missing plugin field: {key}")
    version = str(data.get("version", ""))
    if version and not is_semver(version):
        add(findings, "error", "plugin.invalid_semver", Path("plugin.json"), f"Invalid SemVer: {version!r}")
    logo = str(data.get("logo", ""))
    if logo and not (root / logo).is_file():
        add(findings, "error", "plugin.missing_logo", Path("plugin.json"), f"Missing logo asset: {logo}")


def _collect_hook_commands(node: object, out: list[str]) -> None:
    if isinstance(node, list):
        for item in node:
            _collect_hook_commands(item, out)
    elif isinstance(node, dict):
        cmd = node.get("command")
        if isinstance(cmd, str):
            out.append(cmd)
        for val in node.values():
            _collect_hook_commands(val, out)


_HOOK_EVENTS = ("PreToolUse", "PostToolUse", "SessionStart", "PreInvocation", "PostInvocation", "Stop")


def _check_hook_targets(root: Path, cmd: str, findings: list[Finding]) -> None:
    for rel_target in re.findall(r"[^\s\"']+\.(?:mjs|py|sh|ps1)", cmd):
        if not (root / rel_target).is_file():
            add(findings, "error", "hooks.missing_script", Path("hooks.json"), f"Missing hook target: {rel_target}")


def validate_hooks_config(root: Path, findings: list[Finding]) -> None:
    hooks_path = root / "hooks.json"
    if not hooks_path.is_file():
        add(findings, "error", "hooks.missing", Path("hooks.json"), "hooks.json is missing")
        return
    try:
        data = json.loads(hooks_path.read_text("utf-8"))
    except (OSError, json.JSONDecodeError):
        return
    hooks_section = data.get("auc")
    if hooks_section is None and any(k in data for k in _HOOK_EVENTS):
        hooks_section = data
    if not isinstance(hooks_section, dict):
        add(findings, "error", "hooks.invalid_schema", Path("hooks.json"), "hooks.json must define 'auc' or Antigravity event keys")
        return
    commands: list[str] = []
    _collect_hook_commands(hooks_section, commands)
    for cmd in commands:
        _check_hook_targets(root, cmd, findings)


def validate_plugin_dirs(root: Path, findings: list[Finding]) -> None:
    for dirname in REQUIRED_DIRS:
        if not (root / dirname).is_dir():
            add(findings, "error", "structure.missing_dir", Path(dirname), f"Missing plugin directory: {dirname}")


def _check_component_group(
    root: Path,
    kind: str,
    paths: list[Path],
    findings: list[Finding],
) -> dict[str, dict[str, object]]:
    registry: dict[str, dict[str, object]] = {}
    names_seen: set[str] = set()
    for path in paths:
        rel = path.relative_to(root)
        data = parse_frontmatter(path, rel, findings)
        if data is None:
            continue
        for field in sorted(REQUIRED_FIELDS[kind] - set(data)):
            add(findings, "error", "frontmatter.required_field", rel, f"Missing required field: {field}")
        expected = path.parent.name if kind == "skill" else path.stem
        if kind != "rule":
            name = str(data.get("name", ""))
            if name != expected:
                add(findings, "error", "frontmatter.name_mismatch", rel, f"name={name!r}, expected {expected!r}")
            if name and name in names_seen:
                add(findings, "error", "frontmatter.duplicate_name", rel, f"Duplicate {kind} name: {name}")
            if name:
                names_seen.add(name)
        version = data.get("version")
        if version is not None and not is_semver(str(version)):
            add(findings, "error", "frontmatter.invalid_semver", rel, f"Invalid SemVer: {version!r}")
        registry[expected] = data
    return registry


def _is_plain_rule_doc(path: Path) -> bool:
    return path.name in {"AGENTS.md", "GEMINI.md"} and extract_frontmatter_raw(path) is None


def validate_frontmatter(
    root: Path, findings: list[Finding]
) -> tuple[dict[str, dict[str, object]], dict[str, dict[str, object]], dict[str, dict[str, object]]]:
    rule_paths = [p for p in sorted((root / "rules").glob("*.md")) if not _is_plain_rule_doc(p)]
    agents = _check_component_group(root, "agent", sorted((root / "agents").glob("*.md")), findings)
    skills = _check_component_group(root, "skill", sorted((root / "skills").glob("*/SKILL.md")), findings)
    rules = _check_component_group(root, "rule", rule_paths, findings)
    return agents, skills, rules


def validate_references(
    root: Path,
    agents: dict[str, dict[str, object]],
    skills: dict[str, dict[str, object]],
    findings: list[Finding],
) -> None:
    for agent_name, data in agents.items():
        path = Path("agents") / f"{agent_name}.md"
        for skill in normalize_list(data.get("skills")):
            if skill not in skills:
                add(findings, "error", "reference.unknown_skill", path, f"Agent references missing skill: {skill}")

    script_pattern = re.compile(r'["\']((?:skills|scripts)/[^"\']+?\.py)["\']')
    for path in (root / "scripts").glob("*.py"):
        text = path.read_text("utf-8", errors="replace")
        for match in script_pattern.finditer(text):
            target_rel = match.group(1)
            if any(char in target_rel for char in "*?[") or (root / target_rel).is_file():
                continue
            line = text.count("\n", 0, match.start()) + 1
            add(findings, "error", "reference.missing_script", path.relative_to(root), f"Missing script: {target_rel}", line)


_MD_LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
_SKIP_SCHEMES = ("#", "http://", "https://", "mailto:", "tel:", "data:", "file://")


def _link_target_missing(path: Path, resolved_root: Path, target_text: str) -> bool:
    target = (path.parent / target_text).resolve()
    if resolved_root not in target.parents or target.exists():
        return False
    if path.relative_to(resolved_root).parts[:1] == ("rules",):
        root_target = (resolved_root / target_text).resolve()
        if resolved_root in root_target.parents and root_target.exists():
            return False
    return True


def _check_md_file_links(path: Path, root: Path, resolved_root: Path, findings: list[Finding]) -> None:
    text = path.read_text("utf-8", errors="replace")
    rel_posix = path.relative_to(root).as_posix()
    for match in _MD_LINK_RE.finditer(text):
        raw = match.group(1).strip()
        target_text = unquote((raw.split()[0].strip("<>") if raw else "").split("#", 1)[0])
        if not target_text or target_text.startswith(_SKIP_SCHEMES):
            continue
        if rel_posix == "skills/documentation-templates/SKILL.md" and target_text.startswith("./docs/"):
            continue
        if _link_target_missing(path, resolved_root, target_text):
            line = text.count("\n", 0, match.start()) + 1
            add(findings, "error", "markdown.missing_link", path.relative_to(root), f"Missing local target: {target_text}", line)


def validate_markdown_links(root: Path, findings: list[Finding]) -> None:
    resolved_root = root.resolve()
    for path in _iter_files(root, "*.md"):
        _check_md_file_links(path, root, resolved_root, findings)


def _validate_memory_index(memory_root: Path, findings: list[Finding]) -> None:
    index = memory_root / "MEMORY.md"
    if not index.is_file():
        add(findings, "error", "memory.index_missing", Path("memory/MEMORY.md"), "Memory index is missing")
        return
    lines = index.read_text("utf-8").splitlines()
    if len(lines) > 200:
        add(findings, "error", "memory.index_too_large", Path("memory/MEMORY.md"), f"Memory index has {len(lines)} lines; maximum is 200")
    entry_pattern = re.compile(r"^- \[(user|feedback|project|reference)\] .+ → ([A-Za-z0-9._-]+\.md)$")
    for line_no, line in enumerate(lines, 1):
        if not line.startswith("- ["):
            continue
        match = entry_pattern.fullmatch(line)
        if not match:
            add(findings, "error", "memory.invalid_entry", Path("memory/MEMORY.md"), "Invalid memory index entry", line_no)
        elif not (memory_root / match.group(2)).is_file():
            add(findings, "error", "memory.missing_topic", Path("memory/MEMORY.md"), f"Missing topic file: {match.group(2)}", line_no)


def validate_memory(root: Path, findings: list[Finding]) -> None:
    memory_root = root / "memory"
    _validate_memory_index(memory_root, findings)
    topics = ("feedback-history.md", "project-conventions.md", "tech-decisions.md", "user-preferences.md")
    for topic in topics:
        path = memory_root / topic
        rel = Path("memory") / topic
        if not path.is_file():
            add(findings, "error", "memory.required_topic", rel, "Required memory topic is missing")
            continue
        data = parse_frontmatter(path, rel, findings)
        if data is None:
            continue
        for field in sorted({"type", "created", "updated"} - set(data)):
            add(findings, "error", "memory.required_field", rel, f"Missing required field: {field}")
        if str(data.get("type", "")) not in {"user", "feedback", "project", "reference"}:
            add(findings, "error", "memory.invalid_type", rel, f"Invalid memory type: {data.get('type')!r}")


def validate_python(root: Path, findings: list[Finding]) -> None:
    for path in _iter_files(root, "*.py"):
        try:
            ast.parse(path.read_text("utf-8"), filename=str(path))
        except (OSError, SyntaxError) as exc:
            add(findings, "error", "python.syntax", path.relative_to(root), str(exc), int(getattr(exc, "lineno", 1) or 1))


def validate_ps1_hygiene(root: Path, findings: list[Finding]) -> None:
    for path in sorted((root / "scripts").glob("*.ps1")):
        rel = path.relative_to(root)
        raw = path.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            add(findings, "error", "ps1.utf8_bom", rel, "PowerShell script contains UTF-8 BOM")
        non_ascii = sum(1 for b in raw if b > 0x7F)
        if non_ascii:
            add(findings, "error", "ps1.non_ascii", rel, f"PowerShell script contains {non_ascii} non-ASCII byte(s)")
        text = raw.decode("utf-8", errors="replace")
        if re.search(r"catch\s*\{\s*\}", text):
            add(findings, "error", "ps1.empty_catch", rel, "Empty catch {} block detected")
        if re.search(r"\bSet-Content\b", text) or "[System.Text.Encoding]::UTF8" in text:
            add(findings, "error", "ps1.unsafe_utf8", rel, "Use UTF8Encoding($false) instead of Set-Content / Encoding::UTF8")


def validate(root: Path) -> list[Finding]:
    findings: list[Finding] = []
    validate_json(root, findings)
    validate_plugin_manifest(root, findings)
    validate_hooks_config(root, findings)
    validate_plugin_dirs(root, findings)
    agents, skills, _rules = validate_frontmatter(root, findings)
    validate_references(root, agents, skills, findings)
    validate_markdown_links(root, findings)
    validate_memory(root, findings)
    validate_python(root, findings)
    validate_ps1_hygiene(root, findings)
    return findings


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Validate Antigravity plugin structure and contracts")
    parser.add_argument("path", nargs="?", default=None, help="Path to plugin root (defaults to parent of scripts/)")
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args()
    root = Path(args.path).resolve() if args.path else Path(__file__).resolve().parents[1]
    if not root.is_dir():
        parser.error(f"Toolkit directory does not exist: {root}")
    findings = validate(root)
    errors = [item for item in findings if item.severity == "error"]
    warnings = [item for item in findings if item.severity == "warning"]
    if args.as_json:
        payload = {"toolkit": str(root), "passed": not errors, "summary": {"errors": len(errors), "warnings": len(warnings)}, "findings": [item.__dict__ for item in findings]}
        print(json.dumps(payload, indent=2, ensure_ascii=False))
    else:
        print(f"Antigravity plugin self-validation: {root}")
        for item in findings:
            print(f"[{item.severity.upper()}] {item.file}:{item.line} {item.code} - {item.message}")
        print(f"Summary: {len(errors)} error(s), {len(warnings)} warning(s)")
        print("[PASS] Plugin is structurally valid." if not errors else "[FAIL] Plugin validation failed.")
    return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
