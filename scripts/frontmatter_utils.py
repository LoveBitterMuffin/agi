#!/usr/bin/env python3
"""Shared YAML frontmatter extraction and PyYAML-free fallback parser."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any


def extract_frontmatter_raw(path: Path) -> str | None:
    text = path.read_text("utf-8", errors="replace").replace("\r\n", "\n")
    if not text.startswith("---\n"):
        return None
    end = text.find("\n---\n", 4)
    return None if end < 0 else text[4:end]


def _strip_quotes(value: str) -> str:
    val = value.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in {"'", '"'}:
        return val[1:-1]
    return val


def _parse_inline_list(value: str) -> list[str]:
    inner = value.strip()[1:-1].strip()
    if not inner:
        return []
    return [_strip_quotes(part) for part in inner.split(",") if _strip_quotes(part)]


def _collect_indented_block(lines: list[str], idx: int, mode: str) -> tuple[str, int]:
    collected: list[str] = []
    while idx < len(lines):
        line = lines[idx]
        if line.strip() and not line[0].isspace():
            break
        collected.append(line.strip() if mode.startswith(">") else line.lstrip())
        idx += 1
    while collected and not collected[-1]:
        collected.pop()
    sep = " " if mode.startswith(">") else "\n"
    text = sep.join(collected)
    return (text.rstrip() if mode.endswith("-") else text), idx


def _collect_yaml_list(lines: list[str], idx: int) -> tuple[list[str], int]:
    items: list[str] = []
    while idx < len(lines):
        stripped = lines[idx].strip()
        if not stripped or stripped.startswith("#"):
            idx += 1
            continue
        if not lines[idx][0].isspace() and not stripped.startswith("-"):
            break
        if not stripped.startswith("-"):
            break
        items.append(_strip_quotes(stripped[1:]))
        idx += 1
    return items, idx


def fallback_frontmatter(raw: str) -> dict[str, Any]:
    data: dict[str, Any] = {}
    lines = raw.splitlines()
    idx = 0
    while idx < len(lines):
        line = lines[idx]
        idx += 1
        if not line or line[0].isspace() or line.lstrip().startswith("#"):
            continue
        match = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if not match:
            continue
        key, val = match.group(1), match.group(2).strip()
        if val in {">", ">-", "|", "|-"}:
            data[key], idx = _collect_indented_block(lines, idx, val)
        elif val.startswith("[") and val.endswith("]"):
            data[key] = _parse_inline_list(val)
        elif not val:
            items, idx = _collect_yaml_list(lines, idx)
            data[key] = items if items else ""
        else:
            data[key] = _strip_quotes(val)
    return data
