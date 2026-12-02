#!/usr/bin/env python3
"""Build deterministic AUC component and runtime metadata."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

SEMVER_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$")


def extract_frontmatter(path: Path) -> str:
    text = path.read_text("utf-8", errors="replace").replace("\r\n", "\n")
    if not text.startswith("---\n"):
        raise ValueError(f"Missing YAML frontmatter: {path}")
    end = text.find("\n---\n", 4)
    if end < 0:
        raise ValueError(f"Unterminated YAML frontmatter: {path}")
    return text[4:end]


def _fallback_frontmatter(raw: str) -> dict[str, Any]:
    data: dict[str, Any] = {}
    for line in raw.splitlines():
        if not line or line[0].isspace() or line.lstrip().startswith("#"):
            continue
        match = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if match:
            key, value = match.groups()
            data[key] = value.strip().strip('"\'')
    return data


def load_frontmatter(path: Path) -> dict[str, Any]:
    raw = extract_frontmatter(path)
    if yaml is not None:
        loaded = yaml.safe_load(raw)
        if not isinstance(loaded, dict):
            raise ValueError(f"Frontmatter must be a mapping: {path}")
        return dict(loaded)
    return _fallback_frontmatter(raw)


def normalize_list(value: object) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [item.strip() for item in value.split(",") if item.strip()]
    return []


def is_semver(value: object) -> bool:
    return isinstance(value, str) and SEMVER_RE.fullmatch(value) is not None


def compatible_range(version: str) -> str:
    match = SEMVER_RE.fullmatch(version)
    if not match:
        raise ValueError(f"Invalid SemVer: {version}")
    return version if int(match.group(1)) == 0 else f"^{version}"


def version_satisfies(version: str, constraint: str) -> bool:
    match = SEMVER_RE.fullmatch(version)
    if not match:
        return False
    current = tuple(int(match.group(i)) for i in range(1, 4))
    if constraint.startswith("^"):
        base_match = SEMVER_RE.fullmatch(constraint[1:])
        if not base_match:
            return False
        base = tuple(int(base_match.group(i)) for i in range(1, 4))
        if base[0] > 0:
            return current >= base and current[0] == base[0]
        if base[1] > 0:
            return current >= base and current[:2] == base[:2]
        return current == base
    return constraint == version


def _relative(root: Path, path: Path) -> str:
    return path.relative_to(root).as_posix()


ROOT_FILES = ("plugin.json", "VERSION", "README.md", "ARCHITECTURE.md", "CHANGELOG.md", "antigravity.json", "hooks.json", "mcp_config.json")
COMPONENT_DIRS = ("agents", "agent", "skills", "workflows", "rules", "memory", "hooks", "harness", "templates", "schemas", "scripts")
SKIP_PARTS = frozenset({"__pycache__", ".pytest_cache", ".git", "node_modules"})


def _resolve_kit_version(root: Path) -> tuple[str, dict[str, Any] | None]:
    plugin_path = root / "plugin.json"
    if plugin_path.is_file():
        plugin_data = json.loads(plugin_path.read_text("utf-8"))
        version = str(plugin_data.get("version", "")).strip()
        if not version:
            raise ValueError("Missing version in plugin.json")
        return version, plugin_data
    version_path = root / "VERSION"
    if version_path.is_file():
        return version_path.read_text("utf-8").strip(), None
    raise FileNotFoundError(f"Missing plugin.json or VERSION in {root}")


def _runtime_manifest(root: Path, plugin_data: dict[str, Any] | None = None) -> dict[str, Any]:
    if plugin_data is not None:
        runtime: dict[str, Any] = {
            "path": "plugin.json",
            "name": plugin_data.get("name"),
            "displayName": plugin_data.get("displayName"),
            "version": plugin_data.get("version"),
        }
        hooks_path = root / "hooks.json"
        if hooks_path.is_file():
            hooks_data = json.loads(hooks_path.read_text("utf-8"))
            section = hooks_data.get("auc") or hooks_data.get("agi") or {}
            runtime["hooksPath"] = "hooks.json"
            runtime["hookEvents"] = sorted(k for k in section if k != "enabled") if isinstance(section, dict) else []
        return runtime

    path = root / "antigravity.json"
    if not path.is_file():
        raise ValueError("Missing Antigravity runtime contract: plugin.json or antigravity.json")
    data = json.loads(path.read_text("utf-8"))
    if data.get("runtime") != "antigravity":
        raise ValueError("antigravity.json runtime must be 'antigravity'")
    return {
        "path": "antigravity.json",
        "schemaVersion": data.get("schemaVersion"),
        "requiredCliCommands": data.get("requiredCliCommands", []),
        "phases": data.get("phases", {}),
    }


def _collect_skills(root: Path, default_version: str) -> dict[str, dict[str, Any]]:
    skills: dict[str, dict[str, Any]] = {}
    for path in sorted((root / "skills").glob("*/SKILL.md")):
        data = load_frontmatter(path)
        skills[path.parent.name] = {
            "path": _relative(root, path),
            "version": str(data.get("version") or default_version),
            "allowedTools": normalize_list(data.get("allowed-tools")),
            "scripts": sorted(_relative(root, item) for item in path.parent.glob("scripts/*.py")),
        }
    return skills


def _collect_agents(root: Path, skills: dict[str, dict[str, Any]], default_version: str) -> dict[str, dict[str, Any]]:
    agents_dir = root / "agents" if (root / "agents").is_dir() else root / "agent"
    agents: dict[str, dict[str, Any]] = {}
    for path in sorted(agents_dir.glob("*.md")):
        data = load_frontmatter(path)
        dependencies: dict[str, str] = {}
        for skill_name in normalize_list(data.get("skills")):
            skill_ver = str(skills.get(skill_name, {}).get("version", default_version))
            dependencies[skill_name] = compatible_range(skill_ver) if is_semver(skill_ver) else skill_ver
        agents[path.stem] = {
            "path": _relative(root, path),
            "version": str(data.get("version") or default_version),
            "model": str(data.get("model", "inherit")),
            "tools": normalize_list(data.get("tools")),
            "requires": {"skills": dependencies},
        }
    return agents


def _collect_workflows(root: Path, default_version: str) -> dict[str, dict[str, Any]]:
    workflows: dict[str, dict[str, Any]] = {}
    for path in sorted((root / "workflows").glob("*.md")):
        data = load_frontmatter(path)
        workflows[path.stem] = {
            "path": _relative(root, path),
            "version": str(data.get("version") or default_version),
            "requires": {"agents": normalize_list(data.get("requires_agents")), "skills": normalize_list(data.get("requires_skills"))},
            "artifactOutputs": normalize_list(data.get("artifact_outputs")),
        }
    return workflows


def _collect_rules(root: Path, default_version: str) -> dict[str, dict[str, Any]]:
    rules: dict[str, dict[str, Any]] = {}
    for path in sorted((root / "rules").glob("*.md")):
        if path.name == "AGENTS.md":
            continue
        data = load_frontmatter(path)
        rules[path.stem] = {
            "path": _relative(root, path),
            "version": str(data.get("version") or default_version),
            "priority": str(data.get("priority", "")),
            "trigger": str(data.get("trigger", "")),
        }
    return rules


def build_manifest(root: Path) -> dict[str, Any]:
    root = root.resolve()
    kit_version, plugin_data = _resolve_kit_version(root)
    skills = _collect_skills(root, kit_version)
    manifest: dict[str, Any] = {
        "$schema": "schemas/manifest.schema.json",
        "schemaVersion": "1.0.0",
        "kitVersion": kit_version,
        "contracts": {"antigravityRuntime": "1.0.0", "componentApi": "1.0.0", "memorySchema": "1.0.0", "rulesApi": "1.0.0", "workflowApi": "1.0.0"},
        "support": {"primary": "Google Antigravity", "official": ["Google Antigravity"], "bestEffort": ["Gemini CLI", "other Markdown-compatible agent tools"], "portableFormat": True},
        "runtimes": {"antigravity": _runtime_manifest(root, plugin_data)},
        "agents": _collect_agents(root, skills, kit_version),
        "skills": skills,
        "workflows": _collect_workflows(root, kit_version),
        "rules": _collect_rules(root, kit_version),
    }
    if plugin_data is not None:
        manifest.update({k: plugin_data[k] for k in ("name", "displayName", "version", "description", "logo") if k in plugin_data})
    return manifest


def canonical_json(data: object) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True) + "\n"


def _iter_dir_files(base: Path) -> list[Path]:
    if not base.is_dir():
        return []
    return [
        path for path in base.rglob("*")
        if path.is_file() and not any(part in SKIP_PARTS for part in path.parts) and path.suffix != ".pyc"
    ]


def component_files(root: Path) -> list[Path]:
    """Return every managed source file covered by the integrity lock."""
    root = root.resolve()
    files = [root / name for name in ROOT_FILES if (root / name).is_file()]
    for directory in COMPONENT_DIRS:
        files.extend(_iter_dir_files(root / directory))
    return sorted({path.resolve() for path in files})


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_lock(root: Path, manifest: dict[str, Any]) -> dict[str, Any]:
    root = root.resolve()
    hashes = {
        path.relative_to(root).as_posix(): sha256_file(path)
        for path in component_files(root)
        if path.name != "manifest.lock.json"
    }
    return {
        "$schema": "schemas/manifest-lock.schema.json",
        "schemaVersion": "1.0.0",
        "kitVersion": manifest["kitVersion"],
        "manifestSha256": hashlib.sha256(canonical_json(manifest).encode("utf-8")).hexdigest(),
        "components": hashes,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect AUC plugin component registry metadata")
    parser.add_argument("path", nargs="?", default=None, help="Path to plugin root or .agents directory")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Print full manifest JSON")
    args = parser.parse_args()
    root = Path(args.path).resolve() if args.path else Path(__file__).resolve().parents[1]
    manifest = build_manifest(root)
    if args.as_json:
        print(canonical_json(manifest), end="")
    else:
        print(f"AUC v{manifest['kitVersion']}: {len(manifest['agents'])} agents, {len(manifest['skills'])} skills, {len(manifest['rules'])} rules")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
