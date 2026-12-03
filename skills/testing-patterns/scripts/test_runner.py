#!/usr/bin/env python3
"""
Test Runner - Unified test execution and coverage reporting
Runs tests and generates coverage report based on project type.

Usage:
    python test_runner.py <project_path> [--coverage]

Supports:
    - Node.js: npm test, jest, vitest
    - Python: pytest, unittest
"""

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from datetime import datetime

# Fix Windows console encoding
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


def _detect_node_tests(project_path: Path) -> dict | None:
    package_json = project_path / "package.json"
    if not package_json.exists():
        return None
    result = {"type": "node", "framework": None, "cmd": None, "coverage_cmd": None}
    try:
        pkg = json.loads(package_json.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError) as exc:
        sys.stderr.write(f"[WARN] Could not parse package.json: {exc}\n")
        return result
    scripts = pkg.get("scripts", {})
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    if "test" in scripts:
        result["framework"], result["cmd"] = "npm test", ["npm", "test"]
    if "vitest" in deps:
        result["framework"] = "vitest"
        result["cmd"] = result["cmd"] or ["npx", "vitest", "run"]
        result["coverage_cmd"] = ["npx", "vitest", "run", "--coverage"]
    elif "jest" in deps:
        result["framework"] = "jest"
        result["cmd"] = result["cmd"] or ["npx", "jest"]
        result["coverage_cmd"] = ["npx", "jest", "--coverage"]
    return result


def detect_test_framework(project_path: Path) -> dict:
    """Detect test framework and commands."""
    if (project_path / "pyproject.toml").exists() or (project_path / "requirements.txt").exists():
        return {
            "type": "python", "framework": "pytest",
            "cmd": [sys.executable, "-m", "pytest", "-v"],
            "coverage_cmd": [sys.executable, "-m", "pytest", "--cov", "--cov-report=term-missing"]
        }
    return _detect_node_tests(project_path) or {"type": "unknown", "framework": None, "cmd": None, "coverage_cmd": None}


def _resolve_command(cmd: list) -> list:
    executable = shutil.which(cmd[0]) or cmd[0]
    full_cmd = [executable, *cmd[1:]]
    if os.name == "nt" and executable.lower().endswith((".cmd", ".bat")):
        return ["cmd.exe", "/d", "/c", *full_cmd]
    return full_cmd


def _parse_test_counts(output: str, result: dict) -> None:
    passed_m = re.search(r'(\d+)\s+passed', output, re.IGNORECASE)
    failed_m = re.search(r'(\d+)\s+failed', output, re.IGNORECASE)
    if passed_m:
        result["tests_passed"] = int(passed_m.group(1))
    if failed_m:
        result["tests_failed"] = int(failed_m.group(1))
    result["tests_run"] = result["tests_passed"] + result["tests_failed"]


def run_tests(cmd: list, cwd: Path) -> dict:
    """Run tests and return results."""
    result = {"passed": False, "output": "", "error": "", "tests_run": 0, "tests_passed": 0, "tests_failed": 0}
    try:
        proc = subprocess.run(
            _resolve_command(cmd), cwd=str(cwd), capture_output=True,
            text=True, encoding="utf-8", errors="replace", timeout=300,
        )
        result["output"] = proc.stdout[:3000] if proc.stdout else ""
        result["error"] = proc.stderr[:500] if proc.stderr else ""
        result["passed"] = proc.returncode == 0
        _parse_test_counts(proc.stdout or "", result)
    except FileNotFoundError:
        result["error"] = f"Command not found: {cmd[0]}"
    except subprocess.TimeoutExpired:
        result["error"] = "Timeout after 300s"
    except OSError as e:
        result["error"] = str(e)
    return result


def main():
    project_path = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    with_coverage = "--coverage" in sys.argv
    
    print(f"\n{'='*60}")
    print(f"[TEST RUNNER] Unified Test Execution")
    print(f"{'='*60}")
    print(f"Project: {project_path}")
    print(f"Coverage: {'enabled' if with_coverage else 'disabled'}")
    print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Detect test framework
    test_info = detect_test_framework(project_path)
    print(f"Type: {test_info['type']}")
    print(f"Framework: {test_info['framework']}")
    print("-"*60)
    
    if not test_info["cmd"]:
        print("No test framework found for this project.")
        output = {
            "script": "test_runner",
            "project": str(project_path),
            "type": test_info["type"],
            "framework": None,
            "passed": True,
            "message": "No tests configured"
        }
        print(json.dumps(output, indent=2))
        sys.exit(0)
    
    # Choose command
    cmd = test_info["coverage_cmd"] if with_coverage and test_info["coverage_cmd"] else test_info["cmd"]
    
    print(f"Running: {' '.join(cmd)}")
    print("-"*60)
    
    # Run tests
    result = run_tests(cmd, project_path)
    
    # Print output (truncated)
    if result["output"]:
        lines = result["output"].split("\n")
        for line in lines[:30]:
            print(line)
        if len(lines) > 30:
            print(f"... ({len(lines) - 30} more lines)")
    
    # Summary
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    
    if result["passed"]:
        print("[PASS] All tests passed")
    else:
        print("[FAIL] Some tests failed")
        if result["error"]:
            print(f"Error: {result['error'][:200]}")
    
    if result["tests_run"] > 0:
        print(f"Tests: {result['tests_run']} total, {result['tests_passed']} passed, {result['tests_failed']} failed")
    
    output = {
        "script": "test_runner",
        "project": str(project_path),
        "type": test_info["type"],
        "framework": test_info["framework"],
        "tests_run": result["tests_run"],
        "tests_passed": result["tests_passed"],
        "tests_failed": result["tests_failed"],
        "passed": result["passed"]
    }
    
    print("\n" + json.dumps(output, indent=2))
    
    sys.exit(0 if result["passed"] else 1)


if __name__ == "__main__":
    main()
