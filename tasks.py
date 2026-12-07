"""Cross-platform task runner: the Makefile's targets for machines without `make` (e.g. Windows).

    python tasks.py setup     # .venv + Python packages + Node packages + Playwright's Chromium
    python tasks.py run       # http://localhost:8000  (add --port 8100 to change it)
    python tasks.py test
    python tasks.py e2e       # needs `run` going in another terminal
    python tasks.py fast      # optional: build the Rust hot path (needs Rust from rustup.rs)
    python tasks.py models    # dataset -> train -> ONNX export -> evaluation
    python tasks.py seed      # reset the demo world

Real-browser data collection (`make collect`) is Linux-only and is not offered here.
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
PY = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def sh(cmd: list, cwd: Path = ROOT, env: dict | None = None) -> None:
    print("›", " ".join(str(c) for c in cmd), flush=True)
    r = subprocess.run([str(c) for c in cmd], cwd=cwd, env={**os.environ, **(env or {})})
    if r.returncode:
        sys.exit(r.returncode)


def tool(name: str) -> str:
    path = shutil.which(name)
    if not path:
        sys.exit(f"'{name}' was not found on PATH. Install it first (see README: Run it).")
    return path


def need_venv() -> None:
    if not PY.exists():
        sys.exit("No .venv yet: run `python tasks.py setup` first.")


def setup(_):
    if sys.version_info < (3, 11):
        sys.exit(f"Python 3.11 or newer is needed (this is {sys.version.split()[0]}).")
    if shutil.which("uv"):
        sh([tool("uv"), "venv", "-q", str(VENV)])
        sh([tool("uv"), "pip", "install", "-q", "--python", PY, "-e", ".[dev]"])
    else:
        if not PY.exists():
            sh([sys.executable, "-m", "venv", VENV])
        sh([PY, "-m", "pip", "install", "-q", "--upgrade", "pip"])
        sh([PY, "-m", "pip", "install", "-q", "-e", ".[dev]"])
    node = ROOT / "generators" / "node"
    sh([tool("npm"), "install", "--silent"], cwd=node)
    sh([tool("npx"), "playwright", "install", "chromium"], cwd=node)
    print("\nSetup done. Next: python tasks.py run, then open http://localhost:8000/pitch")


def run(a):
    need_venv()
    print(f"Open http://localhost:{a.port}/pitch  (use localhost, not 127.0.0.1). Ctrl+C stops it.")
    sh([PY, "-m", "uvicorn", "sutradhar.web:app", "--port", a.port, "--no-access-log"])


def test(_):
    need_venv()
    sh([PY, "-m", "pytest", "-q"])


def e2e(a):
    sh([tool("node"), "e2e/flow.js"],
       env={"NODE_PATH": str(ROOT / "generators" / "node" / "node_modules"), "BASE": f"http://localhost:{a.port}"})


def fast(_):
    need_venv()
    tool("cargo")
    maturin = VENV / ("Scripts/maturin.exe" if os.name == "nt" else "bin/maturin")
    sh([maturin, "develop", "--release", "-q"], cwd=ROOT / "fastpath", env={"VIRTUAL_ENV": str(VENV)})


def models(_):
    need_venv()
    for mod in ("sutradhar.gen.build", "sutradhar.train", "sutradhar.export_onnx", "sutradhar.evaluate"):
        sh([PY, "-m", mod])
    print("\nResults: results/results.md")


def seed(_):
    need_venv()
    sh([PY, "-m", "sutradhar.seed", "--reset"])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="task", required=True)
    for name, fn in [("setup", setup), ("run", run), ("pitch", run), ("test", test), ("e2e", e2e),
                     ("fast", fast), ("models", models), ("seed", seed)]:
        p = sub.add_parser(name)
        if fn in (run, e2e):
            p.add_argument("--port", default="8000")
        p.set_defaults(fn=fn)
    a = ap.parse_args()
    try:
        a.fn(a)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
