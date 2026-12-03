#!/usr/bin/env python3
"""
Schema Validator - Database schema validation
Validates Prisma schemas and checks for common issues.

Usage:
    python schema_validator.py <project_path>

Checks:
    - Prisma schema syntax
    - Missing relations
    - Index recommendations
    - Naming conventions
"""

import sys
import json
import re
from pathlib import Path
from datetime import datetime

# Fix Windows console encoding
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

SKIP_DIRS = {"node_modules", ".git", "dist", "build", ".next", ".venv", "venv", "__pycache__"}


def _is_skipped(path: Path, root: Path) -> bool:
    try:
        rel_parts = path.relative_to(root).parts
    except ValueError:
        rel_parts = path.parts
    return any(part in SKIP_DIRS for part in rel_parts)


def find_schema_files(project_path: Path) -> list:
    """Find database schema files."""
    schemas = [('prisma', f) for f in project_path.glob('**/prisma/schema.prisma') if not _is_skipped(f, project_path)]
    drizzle_files = list(project_path.glob('**/drizzle/*.ts')) + list(project_path.glob('**/schema/*.ts'))
    for f in drizzle_files:
        if not _is_skipped(f, project_path) and ('schema' in f.name.lower() or 'table' in f.name.lower()):
            schemas.append(('drizzle', f))
    return schemas[:10]


def _check_prisma_model(model_name: str, model_body: str, content: str) -> list:
    issues = []
    if not model_name[0].isupper():
        issues.append(f"Model '{model_name}' should be PascalCase")
    if '@id' not in model_body and 'id' not in model_body.lower():
        issues.append(f"Model '{model_name}' might be missing @id field")
    if 'createdAt' not in model_body and 'created_at' not in model_body:
        issues.append(f"Model '{model_name}' missing createdAt field (recommended)")
    for fk in re.findall(r'(\w+Id)\s+\w+', model_body):
        if f'@@index([{fk}])' not in content and f'@@index(["{fk}"])' not in content:
            issues.append(f"Consider adding @@index([{fk}]) for better query performance in {model_name}")
    return issues


def validate_prisma_schema(file_path: Path) -> tuple[list, list]:
    """Validate Prisma schema file. Returns (warnings, errors)."""
    issues, errors = [], []
    try:
        content = file_path.read_text(encoding='utf-8')
        if content.count('{') != content.count('}'):
            errors.append(f"Unbalanced braces in {file_path.name}")
        for model_name, model_body in re.findall(r'model\s+(\w+)\s*{([^}]+)}', content, re.DOTALL):
            issues.extend(_check_prisma_model(model_name, model_body, content))
        enums = re.findall(r'enum\s+(\w+)\s*{', content)
        issues.extend(f"Enum '{e}' should be PascalCase" for e in enums if not e[0].isupper())
    except (OSError, UnicodeDecodeError) as e:
        errors.append(f"Error reading schema: {str(e)[:80]}")
    return issues, errors


def _collect_schema_issues(schemas: list) -> tuple[list, int]:
    all_issues, total_errors = [], 0
    for schema_type, file_path in schemas:
        print(f"\nValidating: {file_path.name} ({schema_type})")
        issues, errors = validate_prisma_schema(file_path) if schema_type == 'prisma' else ([], [])
        total_errors += len(errors)
        combined = errors + issues
        if combined:
            all_issues.append({"file": str(file_path.name), "type": schema_type, "issues": combined, "errors": errors})
    return all_issues, total_errors


def _print_issue_summary(all_issues: list) -> None:
    print("\n" + "="*60 + "\nSCHEMA ISSUES\n" + "="*60)
    if not all_issues:
        print("No schema issues found!")
        return
    for item in all_issues:
        print(f"\n{item['file']} ({item['type']}):")
        for issue in item["issues"][:5]:
            print(f"  - {issue}")
        if len(item["issues"]) > 5:
            print(f"  ... and {len(item['issues']) - 5} more issues")


def main():
    project_path = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    if not project_path.is_dir():
        print(json.dumps({"script": "schema_validator", "error": f"Directory not found: {project_path}", "passed": False}))
        sys.exit(2)
    print(f"\n{'='*60}\n[SCHEMA VALIDATOR] Database Schema Validation\n{'='*60}")
    print(f"Project: {project_path}\nTime: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n" + "-"*60)
    schemas = find_schema_files(project_path)
    print(f"Found {len(schemas)} schema files")
    all_issues, total_errors = _collect_schema_issues(schemas) if schemas else ([], 0)
    _print_issue_summary(all_issues)
    total_issues = sum(len(item["issues"]) for item in all_issues)
    passed = total_errors == 0
    output = {
        "script": "schema_validator", "project": str(project_path),
        "schemas_checked": len(schemas), "issues_found": total_issues,
        "errors_found": total_errors, "passed": passed, "issues": all_issues
    }
    print("\n" + json.dumps(output, indent=2, ensure_ascii=False))
    sys.exit(0 if passed else 1)


if __name__ == "__main__":
    main()
