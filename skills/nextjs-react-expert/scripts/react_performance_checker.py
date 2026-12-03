#!/usr/bin/env python3
"""
React Performance Checker
Automated performance audit for React/Next.js projects
Based on Vercel Engineering best practices
"""

import os
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

SKIP_DIRS = {
    ".git", ".next", ".agents", "node_modules", "dist", "build",
    "coverage", "out", ".turbo", ".cache", "vendor",
}


def _unique_paths(candidates) -> list[Path]:
    seen, result = set(), []
    for filepath in candidates:
        resolved = filepath.resolve()
        if resolved not in seen:
            seen.add(resolved)
            result.append(filepath)
    return result


def _collect_matches(checker, extensions: list, bucket: list, severity: str, issue: str, fix: str, section: str, predicate) -> None:
    for filepath in checker._iter_files(extensions):
        content = checker._read_cached(filepath)
        if content and predicate(content):
            bucket.append({'file': str(filepath.relative_to(checker.project_path)), 'type': severity, 'issue': issue, 'fix': fix, 'section': section})


def _find_static_importers(checker, ts_contents: list) -> None:
    for filepath, content in ts_contents:
        if len(content) <= 10000:
            continue
        stem = filepath.stem
        matches = [
            cf for cf, cc in ts_contents
            if cf != filepath and (f"import {stem}" in cc or f"import {{ {stem}" in cc) and 'dynamic(' not in cc
        ]
        if not matches:
            continue
        checker.warnings.append({
            'file': str(matches[0].relative_to(checker.project_path)),
            'type': 'CRITICAL', 'issue': f'Large component {stem} imported statically',
            'fix': 'Use dynamic() for code splitting', 'section': '2-bundle-bundle-size-optimization.md',
        })


class PerformanceChecker:
    def __init__(self, project_path: str):
        self.project_path = Path(project_path).resolve()
        self.issues = []
        self.warnings = []
        self.passed = []
        self.scan_roots = self._discover_scan_roots()
        self._file_cache: dict[Path, str] = {}

    def _read_cached(self, filepath: Path) -> str | None:
        if filepath in self._file_cache:
            return self._file_cache[filepath]
        try:
            text = filepath.read_text(encoding="utf-8", errors="replace")
        except OSError as exc:
            sys.stderr.write(f"[WARN] Could not read {filepath}: {exc}\n")
            return None
        self._file_cache[filepath] = text
        return text

    def _discover_scan_roots(self):
        """Prefer actual React source roots over generated or unrelated files."""
        candidates = []
        for base in (self.project_path, self.project_path / "web"):
            package_json = base / "package.json"
            if not package_json.exists():
                continue
            try:
                package_text = package_json.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            if not any(name in package_text for name in ('"next"', '"react"')):
                continue
            source = base / "src"
            candidates.append(source if source.is_dir() else base)
        return candidates or [self.project_path]

    def _iter_files(self, extensions):
        """Yield project files matching the given extensions."""
        candidates = (
            p for root in self.scan_roots for ext in extensions for p in root.rglob(f"*.{ext}")
            if not any(part in SKIP_DIRS for part in p.relative_to(self.project_path).parts)
        )
        return _unique_paths(candidates)

    def check_waterfalls(self):
        """Check for sequential await patterns (Section 1)"""
        print("\n[*] Checking for waterfalls (sequential awaits)...")
        _collect_matches(
            self, ['ts', 'tsx', 'js', 'jsx'], self.issues, 'CRITICAL',
            'Sequential awaits detected (waterfall)', 'Use Promise.all() for parallel fetching',
            '1-async-eliminating-waterfalls.md',
            lambda c: bool(re.findall(r'await\s+\w+.*?\n\s*await\s+\w+', c)),
        )

    def check_barrel_imports(self):
        """Check for barrel imports (Section 2)"""
        print("[*] Checking for barrel imports...")
        _collect_matches(
            self, ['ts', 'tsx', 'js', 'jsx'], self.warnings, 'CRITICAL',
            'Potential barrel imports detected', 'Import directly from specific files',
            '2-bundle-bundle-size-optimization.md',
            lambda c: bool(re.findall(r"import[^;\n]*from\s+['\"](?:@/|\.{1,2}/)[^'\"]*/index['\"]", c)),
        )

    def check_dynamic_imports(self):
        """Check if large components use dynamic imports (Section 2)"""
        print("[*] Checking for missing dynamic imports...")
        ts_contents = [(f, c) for f in self._iter_files(['ts', 'tsx']) if (c := self._read_cached(f)) is not None]
        _find_static_importers(self, ts_contents)

    def check_useEffect_fetching(self):
        """Check for data fetching in useEffect (Section 4)"""
        print("[*] Checking for useEffect data fetching...")
        _collect_matches(
            self, ['ts', 'tsx'], self.warnings, 'MEDIUM-HIGH',
            'Data fetching in useEffect', 'Consider using SWR or React Query for deduplication',
            '4-client-client-side-data-fetching.md',
            lambda c: 'useEffect' in c and bool(re.search(r'useEffect.*?fetch\(', c, re.DOTALL)),
        )

    def check_missing_memoization(self):
        """Check for missing React.memo, useMemo, useCallback (Section 5)"""
        print("[*] Checking for missing memoization...")
        _collect_matches(
            self, ['tsx'], self.warnings, 'MEDIUM',
            'Component with props not memoized', 'Consider using React.memo if props are stable',
            '5-rerender-re-render-optimization.md',
            lambda c: 'React.memo' not in c and 'memo(' not in c and bool(re.findall(r'(?:export\s+)?(?:const|function)\s+([A-Z]\w+)', c)) and ('props:' in c or 'Props>' in c),
        )

    def check_image_optimization(self):
        """Check for unoptimized images (Section 6)"""
        print("[*] Checking for image optimization...")
        _collect_matches(
            self, ['ts', 'tsx', 'js', 'jsx'], self.warnings, 'MEDIUM',
            'Using <img> instead of next/image', 'Use next/image for automatic optimization',
            '6-rendering-rendering-performance.md',
            lambda c: '<img' in c and 'next/image' not in c,
        )

    def generate_report(self):
        """Generate final report"""
        print("\n" + "="*60)
        print("REACT PERFORMANCE AUDIT REPORT")
        print("="*60)

        print(f"\n[CRITICAL ISSUES] ({len([i for i in self.issues if i['type'] == 'CRITICAL'])})")
        for issue in self.issues:
            if issue['type'] == 'CRITICAL':
                print(f"  - {issue['file']}")
                print(f"    Issue: {issue['issue']}")
                print(f"    Fix: {issue['fix']}")
                print(f"    Reference: {issue['section']}\n")

        print(f"\n[WARNINGS] ({len(self.warnings)})")
        for warning in self.warnings[:10]:  # Show first 10
            print(f"  - {warning['file']}")
            print(f"    Issue: {warning['issue']}")
            print(f"    Fix: {warning['fix']}")
            print(f"    Reference: {warning['section']}\n")

        if len(self.warnings) > 10:
            print(f"  ... and {len(self.warnings) - 10} more warnings")

        print("\n" + "="*60)
        print(f"SUMMARY:")
        print(f"  Critical Issues: {len([i for i in self.issues if i['type'] == 'CRITICAL'])}")
        print(f"  Warnings: {len(self.warnings)}")
        print("="*60)

        if len(self.issues) == 0 and len(self.warnings) == 0:
            print("\n[SUCCESS] No major performance issues detected!")
        else:
            print("\n[ACTION REQUIRED] Review and fix issues above")
            print("Priority: CRITICAL > HIGH > MEDIUM > LOW")

    def run(self):
        """Run all checks"""
        print("="*60)
        print("React Performance Checker (Vercel Engineering)")
        print("="*60)
        print(f"Scanning: {self.project_path}")

        self.check_waterfalls()
        self.check_barrel_imports()
        self.check_dynamic_imports()
        self.check_useEffect_fetching()
        self.check_missing_memoization()
        self.check_image_optimization()

        self.generate_report()
        return len(self.issues) == 0


def main():
    import argparse

    parser = argparse.ArgumentParser(description="Audit React/Next.js performance patterns")
    parser.add_argument("project_path", nargs="?", default=".")
    parser.add_argument("--fail-on-warnings", action="store_true", help="Treat advisory warnings as blocking")
    args = parser.parse_args()

    if not os.path.isdir(args.project_path):
        parser.error(f"Path not found: {args.project_path}")

    checker = PerformanceChecker(args.project_path)
    critical_passed = checker.run()
    passed = critical_passed and (not args.fail_on_warnings or not checker.warnings)
    return 0 if passed else 1


if __name__ == '__main__':
    raise SystemExit(main())
