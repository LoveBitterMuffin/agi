#!/usr/bin/env python3
"""Auto Preview - AUC: manages local development preview server (start/stop/status)."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
from pathlib import Path

AGENT_DIR = Path(".agents")
PID_FILE = AGENT_DIR / "preview.pid"
LOG_FILE = AGENT_DIR / "preview.log"
META_FILE = AGENT_DIR / "preview.json"


def _configure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")


def is_running(pid: int) -> bool:
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def get_start_command(root: Path) -> list[str] | None:
    pkg_file = root / "package.json"
    if not pkg_file.is_file():
        return None
    scripts = json.loads(pkg_file.read_text(encoding="utf-8")).get("scripts", {})
    if "dev" in scripts:
        return ["npm", "run", "dev"]
    return ["npm", "start"] if "start" in scripts else None


def _read_running_pid() -> int | None:
    if not PID_FILE.is_file():
        return None
    try:
        pid = int(PID_FILE.read_text(encoding="utf-8").strip())
        return pid if is_running(pid) else None
    except (OSError, ValueError):
        return None


def start_server(port: int, base_url: str | None = None) -> None:
    existing_pid = _read_running_pid()
    if existing_pid is not None:
        print(f"Preview already running (PID: {existing_pid})")
        return

    root = Path(".").resolve()
    cmd = get_start_command(root)
    if not cmd:
        print("Error: No 'dev' or 'start' script found in package.json", file=sys.stderr)
        sys.exit(1)

    env = {**os.environ, "PORT": str(port)}
    url = base_url or f"http://localhost:{port}"
    exec_cmd = cmd
    if sys.platform == "win32":
        sh_cmd = shutil.which(cmd[0]) or cmd[0]
        exec_cmd = ["cmd.exe", "/d", "/c", sh_cmd, *cmd[1:]] if sh_cmd.lower().endswith((".cmd", ".bat")) else [sh_cmd, *cmd[1:]]

    AGENT_DIR.mkdir(parents=True, exist_ok=True)
    with LOG_FILE.open("w", encoding="utf-8") as log:
        proc = subprocess.Popen(exec_cmd, cwd=str(root), stdout=log, stderr=log, env=env, shell=False)

    PID_FILE.write_text(str(proc.pid), encoding="utf-8")
    META_FILE.write_text(json.dumps({"pid": proc.pid, "port": port, "url": url}), encoding="utf-8")
    print(f"Preview started (PID: {proc.pid})\nLogs: {LOG_FILE}\nURL: {url}")


def stop_server() -> None:
    if not PID_FILE.is_file():
        print("No preview server found.")
        return
    try:
        pid = int(PID_FILE.read_text(encoding="utf-8").strip())
        if not is_running(pid):
            print("Process was not running.")
        elif sys.platform != "win32":
            os.kill(pid, signal.SIGTERM)
            print(f"Preview stopped (PID: {pid})")
        else:
            subprocess.call(["taskkill", "/F", "/T", "/PID", str(pid)])
            print(f"Preview stopped (PID: {pid})")
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f"Error stopping server: {exc}", file=sys.stderr)
    finally:
        PID_FILE.unlink(missing_ok=True)
        META_FILE.unlink(missing_ok=True)


def status_server(default_port: int, default_url: str | None = None) -> None:
    pid = _read_running_pid()
    url = default_url or f"http://localhost:{default_port}"
    if META_FILE.is_file():
        try:
            url = str(json.loads(META_FILE.read_text(encoding="utf-8")).get("url") or url)
        except (OSError, ValueError):
            pass

    print("\n=== Preview Status ===")
    if pid is not None:
        print(f"Status: Running\nPID: {pid}\nURL: {url}\nLogs: {LOG_FILE}")
    else:
        print("Status: Stopped")
    print("======================\n")


def main() -> None:
    _configure_stdio()
    default_port = int(os.environ.get("PORT", "3000"))
    parser = argparse.ArgumentParser(description="AUC Auto Preview Server Manager")
    parser.add_argument("action", choices=["start", "stop", "status"])
    parser.add_argument("port", nargs="?", type=int, default=default_port)
    parser.add_argument("--url", default=os.environ.get("PREVIEW_URL"), help="Explicit preview URL")
    args = parser.parse_args()
    if args.action == "start":
        start_server(args.port, args.url)
    elif args.action == "stop":
        stop_server()
    else:
        status_server(args.port, args.url)


if __name__ == "__main__":
    main()
