#!/usr/bin/env python3
"""
Lint Runner - Unified linting and type checking
Runs appropriate linters based on project type.

Usage:
    python lint_runner.py <project_path>

Supports:
    - Node.js: npm run lint, npx tsc --noEmit
    - Python: ruff check, mypy
"""

import subprocess
import sys
import json
import os
import shutil
from pathlib import Path
from datetime import datetime

# Fix Windows console encoding
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


def _detect_node_linters(project_path: Path) -> list:
    package_json = project_path / "package.json"
    if not package_json.exists():
        return []
    linters = []
    try:
        pkg = json.loads(package_json.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError) as exc:
        sys.stderr.write(f"[WARN] Could not parse package.json: {exc}\n")
        return linters
    scripts = pkg.get("scripts", {})
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    if "lint" in scripts:
        linters.append({"name": "npm lint", "cmd": ["npm", "run", "lint"]})
    elif "eslint" in deps:
        linters.append({"name": "eslint", "cmd": ["npx", "eslint", "."]})
    if "typescript" in deps or (project_path / "tsconfig.json").exists():
        linters.append({"name": "tsc", "cmd": ["npx", "tsc", "--noEmit"]})
    return linters


def detect_project_type(project_path: Path) -> dict:
    """Detect project type and available linters (supports monorepos)."""
    types, linters = [], []
    if (project_path / "package.json").exists():
        types.append("node")
        linters.extend(_detect_node_linters(project_path))
    if (project_path / "pyproject.toml").exists() or (project_path / "requirements.txt").exists():
        types.append("python")
        linters.append({"name": "ruff", "cmd": ["ruff", "check", "."]})
        if (project_path / "mypy.ini").exists() or (project_path / "pyproject.toml").exists():
            linters.append({"name": "mypy", "cmd": ["mypy", "."]})
    return {"type": "+".join(types) if types else "unknown", "linters": linters}


def run_linter(linter: dict, cwd: Path) -> dict:
    """Run a single linter and return results."""
    result = {
        "name": linter["name"],
        "passed": False,
        "output": "",
        "error": ""
    }
    
    try:
        cmd = linter["cmd"]
        
        # Resolve executable safely without shell=True
        executable = shutil.which(cmd[0]) or cmd[0]
        full_cmd = [executable] + cmd[1:]
        if os.name == "nt" and executable.lower().endswith((".cmd", ".bat")):
            full_cmd = ["cmd.exe", "/d", "/c"] + full_cmd
        
        proc = subprocess.run(
            full_cmd,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            encoding='utf-8',
            errors='replace',
            timeout=120,
            shell=False
        )
        
        result["output"] = proc.stdout[:2000] if proc.stdout else ""
        result["error"] = proc.stderr[:500] if proc.stderr else ""
        result["passed"] = proc.returncode == 0
        
    except FileNotFoundError:
        result["error"] = f"Command not found: {linter['cmd'][0]}"
    except subprocess.TimeoutExpired:
        result["error"] = "Timeout after 120s"
    except Exception as e:
        result["error"] = str(e)
    
    return result


def main():
    project_path = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    if not project_path.is_dir():
        print(json.dumps({"script": "lint_runner", "error": f"Directory not found: {project_path}", "passed": False}))
        sys.exit(2)
    
    print(f"\n{'='*60}")
    print(f"[LINT RUNNER] Unified Linting")
    print(f"{'='*60}")
    print(f"Project: {project_path}")
    print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Detect project type
    project_info = detect_project_type(project_path)
    print(f"Type: {project_info['type']}")
    print(f"Linters: {len(project_info['linters'])}")
    print("-"*60)
    
    if not project_info["linters"]:
        print("No linters found for this project type.")
        output = {
            "script": "lint_runner",
            "project": str(project_path),
            "type": project_info["type"],
            "checks": [],
            "passed": True,
            "message": "No linters configured"
        }
        print(json.dumps(output, indent=2))
        sys.exit(0)
    
    # Run each linter
    results = []
    all_passed = True
    
    for linter in project_info["linters"]:
        print(f"\nRunning: {linter['name']}...")
        result = run_linter(linter, project_path)
        results.append(result)
        
        if result["passed"]:
            print(f"  [PASS] {linter['name']}")
        else:
            print(f"  [FAIL] {linter['name']}")
            if result["error"]:
                print(f"  Error: {result['error'][:200]}")
            all_passed = False
    
    # Summary
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    
    for r in results:
        icon = "[PASS]" if r["passed"] else "[FAIL]"
        print(f"{icon} {r['name']}")
    
    output = {
        "script": "lint_runner",
        "project": str(project_path),
        "type": project_info["type"],
        "checks": results,
        "passed": all_passed
    }
    
    print("\n" + json.dumps(output, indent=2))
    
    sys.exit(0 if all_passed else 1)


if __name__ == "__main__":
    main()
