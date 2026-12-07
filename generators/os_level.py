"""OS-level automation sessions for the dataset (hard mode, label: scripted bot).

Input is injected at the X server with pyautogui into a normal, headed Chromium on a virtual
display, so every event the page sees is isTrusted and navigator.webdriver is false: the browser
is not automated at all. Element positions are read over the DevTools protocol (read-only
Runtime.evaluate); no input goes through it. This is the attacker class that defeats every
browser-side automation flag, so only motor and timing laws can catch it.

Usage: python generators/os_level.py COUNT      (dev server with SUTRADHAR_DEV=1 on BASE)
"""
from __future__ import annotations

import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

BASE = os.environ.get("BASE", "http://localhost:8100")
CHROME = os.environ.get("CHROME", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome")
OUT = Path(__file__).resolve().parents[1] / "data" / "streams" / "real" / "hard.jsonl"
W, H, DISPLAY = 1360, 900, ":97"


class Page:
    def __init__(self, port: int):
        self.port = port
        self.ws = None

    def connect(self):
        from websockets.sync.client import connect
        for _ in range(50):
            try:
                tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json"))
                tab = next(t for t in tabs if t.get("type") == "page")
                self.ws = connect(tab["webSocketDebuggerUrl"], max_size=None)
                return
            except Exception:
                time.sleep(0.2)
        raise RuntimeError("devtools not reachable")

    def eval(self, expr: str):
        mid = random.getrandbits(30)
        self.ws.send(json.dumps({"id": mid, "method": "Runtime.evaluate", "params": {"expression": expr, "returnByValue": True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == mid:
                return m.get("result", {}).get("result", {}).get("value")

    def wait(self, cond: str, timeout=15):
        end = time.time() + timeout
        while time.time() < end:
            try:
                if self.eval(cond):
                    return
            except Exception:
                self.connect()
            time.sleep(0.15)
        raise TimeoutError(cond)

    def centre(self, sel: str):
        r = self.eval(f"""(()=>{{const e=document.querySelector({json.dumps(sel)}); if(!e) return null;
            e.scrollIntoView({{block:'center'}}); const b=e.getBoundingClientRect();
            return [b.left+b.width/2, b.top+b.height/2, b.width, b.height, window.outerHeight-window.innerHeight]}})()""")
        if not r:
            raise LookupError(sel)
        x, y, w, h, chrome_h = r
        return x + random.uniform(-w / 4, w / 4), y + chrome_h + random.uniform(-h / 5, h / 5)


def session(pg: Page, gui, style: str):
    tween = {"linear": gui.linear, "ease": gui.easeInOutQuad, "out": gui.easeOutQuad}[style]

    def click(sel):
        x, y = pg.centre(sel)
        gui.moveTo(x, y, duration=random.uniform(0.15, 0.6), tween=tween)
        time.sleep(random.uniform(0.02, 0.15))
        gui.click()

    def type_(text):
        gui.write(text, interval=random.uniform(0.03, 0.12))

    def pause():
        time.sleep(random.uniform(0.2, 1.2))

    pg.eval(f"location.href={json.dumps(BASE + '/login')}")
    pg.wait("document.readyState==='complete' && !!document.querySelector('#username')")
    pause(); click("#username"); type_(random.choice(["asha", "rahul"]))
    pause(); click("#password"); type_("demo1234")
    pause(); click("#login-btn")
    pg.wait("location.pathname==='/dashboard' && document.readyState==='complete'")
    pause(); click("a[href='/transfer']")
    pg.wait("location.pathname==='/transfer' && document.readyState==='complete'")
    pause()
    payee = random.choice(["cityelectric@examplebank", "metrofibre@examplebank", "freshmart@examplebank"])
    pg.eval(f"(()=>{{const s=document.querySelector('#payee'); s.value={json.dumps(payee)}; s.dispatchEvent(new Event('change',{{bubbles:true}}))}})()")
    pause(); click("#amount"); type_(str(random.randint(300, 2500)))
    pause(); click("#pay-btn")
    pg.wait("!!document.querySelector('.sd-verdict')")
    pg.eval("window.SutradharLogger && window.SutradharLogger.flush()")
    time.sleep(0.5)
    sid = pg.eval("document.body.dataset.sid")
    r = json.load(urllib.request.urlopen(f"{BASE}/dev/session/{sid}"))
    return {"segment": "hard", "framework": "os-level-pyautogui", "motion": style, "label_class": "scripted_bot", "hard_mode": True,
            "provenance": "real-browser", "input_mode": "automation", "device": "desktop", "meta": r["meta"], "events": r["events"]}


def main(n: int):
    xvfb = subprocess.Popen(["Xvfb", DISPLAY, "-screen", "0", f"{W}x{H}x24", "-ac", "-nolisten", "tcp"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.environ["DISPLAY"] = DISPLAY
    xa = Path(tempfile.mkdtemp(prefix="sd-xa-")) / "Xauthority"
    xa.touch()
    os.environ["XAUTHORITY"] = str(xa)
    time.sleep(1.0)
    import types
    sys.modules.setdefault("mouseinfo", types.ModuleType("mouseinfo"))  # GUI helper needs tkinter; unused
    import pyautogui as gui
    gui.FAILSAFE = False
    gui.PAUSE = 0
    ok = 0
    try:
        for i in range(n):
            prof = tempfile.mkdtemp(prefix="sd-os-")
            port = 9300 + i % 50
            ch = subprocess.Popen([CHROME, "--no-sandbox", "--kiosk", f"--window-size={W},{H}", "--window-position=0,0",
                                   "--no-first-run", "--no-default-browser-check", "--disable-gpu", f"--user-data-dir={prof}",
                                   f"--remote-debugging-port={port}", "about:blank"],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                pg = Page(port)
                pg.connect()
                gui.moveTo(random.randint(50, W - 50), random.randint(50, H - 50))
                row = session(pg, gui, random.choice(["linear", "ease", "out"]))
                OUT.parent.mkdir(parents=True, exist_ok=True)
                with OUT.open("a", encoding="utf-8") as f:
                    f.write(json.dumps(row) + "\n")
                ok += 1
            except Exception as e:  # keep going; report at the end
                print(f"run {i} failed: {e!r}", file=sys.stderr)
            finally:
                ch.terminate()
                ch.wait(timeout=10)
                shutil.rmtree(prof, ignore_errors=True)
    finally:
        xvfb.terminate()
    print(f"os-level: {ok}/{n} ok")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 5)
