#!/usr/bin/env python3
"""Generate or verify the AUC component registry and lock file."""
from __future__ import annotations

import argparse
from pathlib import Path

from component_registry import build_lock, build_manifest, canonical_json


def check_file(path: Path, expected: str) -> bool:
    return path.is_file() and path.read_text("utf-8") == expected


def _verify_outputs(outputs: list[tuple[Path, str]], require_files: bool) -> int:
    existing = [path for path, _ in outputs if path.is_file()]
    if not existing and not require_files:
        print("Component registry verified in memory (no generated manifest files present).")
        return 0
    stale = [path.name for path, expected in outputs if not check_file(path, expected)]
    if stale:
        print("Stale generated registry files: " + ", ".join(stale))
        return 1
    print("Component registry is synchronized.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate or verify AUC manifest.json and manifest.lock.json")
    parser.add_argument("path", nargs="?", default=None, help="Path to plugin root or .agents directory")
    parser.add_argument("--check", action="store_true", help="Verify registry builds cleanly and matches any generated files")
    parser.add_argument("--require-files", action="store_true", help="Fail --check if manifest.json/manifest.lock.json are absent")
    args = parser.parse_args()

    root = Path(args.path).resolve() if args.path else Path(__file__).resolve().parents[1]
    manifest = build_manifest(root)
    lock = build_lock(root, manifest)
    outputs = [(root / "manifest.json", canonical_json(manifest)), (root / "manifest.lock.json", canonical_json(lock))]

    if args.check:
        return _verify_outputs(outputs, args.require_files)

    for path, content in outputs:
        path.write_text(content, "utf-8")
        print(f"Wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
