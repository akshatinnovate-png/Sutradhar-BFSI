"""Behaviour simulator: event streams in the logger's schema for every dataset segment.

Simulated streams are labelled provenance="simulated" everywhere they flow, so no result
built on them can be mistaken for one built on collected human or real-agent sessions.

Each actor walks the same banking task (log in, open Pay & Transfer, pick a payee, type an
amount, pay) on a page model whose dom_tokens vary per page view (perception probes) while
visible_words do not.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass

ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"]
OFFS = [0, 0.5, 0.75, 1.25]
POS = {c: (x + OFFS[y], y) for y, r in enumerate(ROWS) for x, c in enumerate(r)}
PROBE_PAD_TOKENS = [0, 0, 260, 1050, 2600]  # aria-hidden padding per page view (logger counts it)


@dataclass
class Target:
    x: float
    y: float
    w: float
    h: float


@dataclass
class Page:
    path: str
    choices: int
    words: int
    dom: int


PAGES = {
    "login": Page("/login", 9, 140, 3600),
    "dashboard": Page("/dashboard", 31, 300, 7400),
    "transfer": Page("/transfer", 24, 190, 6100),
    "confirm": Page("/transfer", 27, 320, 7900),
    "open_account": Page("/open-account", 18, 230, 6600),
}


def task(rng: random.Random, kind: str = "payment") -> list[dict]:
    """A step list: page arrivals, clicks on targets and typing into fields."""
    def tgt(x, y, w, h):
        return Target(x + rng.gauss(0, 6), y + rng.gauss(0, 4), w, h)
    if kind == "onboarding":
        steps = [{"page": "open_account"}]
        y = 260
        for field, kind_, n in [("full_name", "letters", rng.randint(9, 18)), ("dob", "digits", 8), ("pan", "mixed", 10),
                                ("mobile", "digits", 10), ("city", "letters", rng.randint(4, 9)),
                                ("username", "letters", rng.randint(5, 10)), ("password", "sensitive", 10)]:
            steps.append({"click": tgt(330, y, 300, 40), "type": kind_, "n": n})
            y += 62
        steps.append({"click": tgt(210, y + 40, 140, 42)})
        return steps
    steps = []
    if rng.random() < 0.6:
        steps += [{"page": "login"}, {"click": tgt(980, 330, 380, 42), "type": "letters", "n": rng.randint(4, 8)},
                  {"click": tgt(980, 410, 380, 42), "type": "sensitive", "n": rng.randint(8, 12)},
                  {"click": tgt(860, 470, 150, 42)}]
    steps += [{"page": "dashboard"}, {"click": tgt(265, 123, 120, 46)}, {"page": "transfer"},
              {"click": tgt(420, 420, 560, 42)}, {"click": tgt(420, 470 + 34 * rng.randint(0, 4), 560, 34)},
              {"click": tgt(300, 590, 270, 42), "type": "digits", "n": rng.randint(3, 5)}]
    if rng.random() < 0.35:
        steps.append({"click": tgt(570, 590, 270, 42), "type": "letters", "n": rng.randint(4, 12)})
    steps += [{"click": tgt(183, 646, 102, 42)}, {"page": "confirm"}]
    if rng.random() < 0.5:
        steps.append({"click": tgt(983, 741, 76, 42)})
    return steps


def _text(rng: random.Random, kind: str, n: int) -> str:
    if kind == "digits":
        return "".join(rng.choice("0123456789") for _ in range(n))
    if kind == "mixed":
        return "".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(5)) + "".join(rng.choice("0123456789") for _ in range(4)) + "q"
    words = ["asha", "verma", "grocery", "market", "rent", "power", "bill", "kumar", "pune", "delhi", "metro", "fresh"]
    s = ""
    while len(s) < n:
        s += rng.choice(words)
    return s[:n]


def _kdist(a: str, b: str):
    pa, pb = POS.get(a), POS.get(b)
    if not pa or not pb:
        return None
    return round(math.hypot(pa[0] - pb[0], pa[1] - pb[1]) * 2) / 2


class Actor:
    """Base executor. Subclasses override the policy hooks."""
    label = "human"
    framework = "human"
    hard_mode = False
    pointer_type = "mouse"

    def __init__(self, rng: random.Random):
        self.rng = rng
        self.t = 1_765_000_000_000 + rng.randint(0, 10**9)
        self.x, self.y = rng.uniform(300, 1000), rng.uniform(200, 600)
        self.events: list[dict] = []
        self.page: Page | None = None
        self.page_stats: dict = {}
        self.trusted = True
        self.meta = {"user_agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36",
                     "webdriver": False, "max_touch_points": 0, "screen": [1920, 1080], "dpr": 1, "languages": 2}
        self.new_page = False

    # -- policy hooks --------------------------------------------------------
    def pause(self, step: dict) -> float:
        return 500.0

    def move(self, tx: float, ty: float, w: float) -> list[tuple[float, float, float]] | None:
        """Return [(x, y, dt_ms)] samples ending at the click point, or None for no pointer path."""
        return None

    def keys(self, text: str) -> list[float] | None:
        """Inter-key intervals in ms, or None to set the value programmatically."""
        return None

    def reading(self) -> float:
        return 0.0

    # -- emission ------------------------------------------------------------
    def emit(self, typ: str, **extra) -> None:
        e = {"t": int(self.t), "type": typ, "is_trusted": self.trusted, "page": self.page.path if self.page else "/"}
        e.update(self.page_stats)
        e.update(extra)
        self.events.append(e)

    def arrive(self, name: str) -> None:
        self.page = PAGES[name]
        self.base_dom = int(self.page.dom * self.rng.uniform(0.97, 1.03))
        self.page_stats = {"choices_on_screen": self.page.choices, "dom_tokens": self.base_dom,
                           "visible_words": self.page.words}
        self.reroll()
        self.t += self.rng.uniform(250, 900)  # navigation
        self.emit("pageview")
        self.new_page = True

    def reroll(self) -> None:
        """Perception probe: the page re-sizes its aria-hidden padding after every action, so
        dom_tokens varies within a page while visible words and controls stay the same."""
        self.page_stats["dom_tokens"] = self.base_dom + self.rng.choice(PROBE_PAD_TOKENS)

    def set_choices(self, step: dict) -> None:
        """Controls in view vary with scrolling, open menus and dialogs."""
        c = step.get("choices") or max(3, int(self.page.choices * self.rng.uniform(0.25, 1.4)))
        self.page_stats["choices_on_screen"] = c

    def click(self, tg: Target) -> None:
        cx, cy = tg.x + self.rng.gauss(0, tg.w / 8), tg.y + self.rng.gauss(0, tg.h / 8)
        path = self.move(cx, cy, min(tg.w, tg.h))
        ptype = self.pointer_type
        if path:
            for x, y, dt in path:
                self.t += dt
                self.x, self.y = x, y
                self.emit("pointermove", pointer={"x": round(x), "y": round(y), "type": ptype})
        else:
            self.x, self.y = cx, cy
        box = {"w": round(tg.w), "h": round(tg.h), "x": round(tg.x), "y": round(tg.y)}
        if ptype != "keyboard":
            self.emit("pointerdown", pointer={"x": round(self.x), "y": round(self.y), "type": ptype}, target_box=box)
            self.t += self.rng.uniform(60, 140) if self.label == "human" else self.rng.uniform(0, 20)
            self.emit("pointerup", pointer={"x": round(self.x), "y": round(self.y), "type": ptype}, target_box=box)
        self.emit("click", pointer={"x": round(self.x), "y": round(self.y), "type": ptype}, target_box=box)

    def type_text(self, kind: str, n: int) -> None:
        if kind == "sensitive":  # the logger records nothing inside password / ID fields
            self.t += n * self.rng.uniform(120, 260) if self.label == "human" else self.rng.uniform(5, 60)
            return
        text = _text(self.rng, kind, n)
        gaps = self.keys(text)
        if gaps is None:
            self.t += self.rng.uniform(5, 40)
            self.emit("input", input_method="programmatic", input_type="insertText")
            return
        prev = None
        for ch, g in zip(text, gaps):
            self.t += g
            cls = "digit" if ch.isdigit() else "letter"
            self.emit("keydown", key_class=cls, key_dist=_kdist(prev, ch) if prev else None)
            self.emit("input", input_method="typed", input_type="insertText")
            self.t += self.rng.uniform(40, 110) if self.label == "human" else self.rng.uniform(1, 8)
            self.emit("keyup", key_class=cls)
            prev = ch

    def scrolls(self) -> None:
        pass

    def run(self, steps: list[dict]) -> dict:
        for s in steps:
            if "page" in s:
                self.arrive(s["page"])
                self.scrolls()
                continue
            self.set_choices(s)
            self.t += max(0.0, self.pause(s) + (self.reading() if self.new_page else 0.0))
            self.new_page = False
            self.click(s["click"])
            if "type" in s:
                self.type_text(s["type"], s["n"])
            self.reroll()
        return {"events": self.events, "meta": self.meta}


# ----------------------------------------------------------------------------- humans
class Human(Actor):
    label = "human"

    def __init__(self, rng, mode: str = "mouse"):
        super().__init__(rng)
        self.mode = mode
        self.speed = rng.gauss(0, 1)  # one latent motor speed drives every channel (coherence)
        s = self.speed
        self.fa, self.fb = 90 + rng.gauss(0, 20), 150 * (1 - 0.13 * s) * (1.35 if mode == "touchpad" else 1)
        self.ha, self.hb = 260 + rng.gauss(0, 50), 150 * (1 - 0.1 * s)
        self.iki = 200 * (1 - 0.14 * s) * (1.3 if mode == "touch" else 1)
        self.wpm = 230 * (1 + 0.12 * s)
        self.pointer_type = {"mouse": "mouse", "touchpad": "mouse", "touch": "touch"}.get(mode, "keyboard")
        if mode == "touch":
            self.meta.update(max_touch_points=5, screen=[412, 915], dpr=2.6,
                             user_agent="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Mobile Safari/537.36")

    def pause(self, step):
        ch = self.page_stats.get("choices_on_screen", 10)
        base = self.ha + self.hb * math.log2(ch + 1)
        if self.mode == "screen_reader":
            base *= 1.8
        return base * math.exp(self.rng.gauss(0, 0.3))

    def reading(self):
        words = self.page_stats.get("visible_words", 100)
        frac = self.rng.uniform(0.15, 0.45)
        wpm = 330 if self.mode == "screen_reader" else self.wpm
        return words * frac / wpm * 60_000

    def move(self, tx, ty, w):
        if self.mode in ("touch", "keyboard_only", "screen_reader"):
            return None
        d = math.hypot(tx - self.x, ty - self.y)
        if d < 3:
            return None
        mt = (self.fa + self.fb * math.log2(d / max(w, 4) + 1)) * math.exp(self.rng.gauss(0, 0.12))
        over = self.rng.random() < 0.25
        ex, ey = (tx + (tx - self.x) * self.rng.uniform(0.04, 0.1), ty + (ty - self.y) * self.rng.uniform(0.04, 0.1)) if over else (tx, ty)
        bend = self.rng.gauss(0, 0.12) * d
        nx, ny = -(ty - self.y) / d, (tx - self.x) / d
        cx, cy = (self.x + ex) / 2 + nx * bend, (self.y + ey) / 2 + ny * bend
        pts, n = [], max(3, int(mt / 16))
        x0, y0 = self.x, self.y
        for i in range(1, n + 1):
            tau = i / n
            s = 10 * tau**3 - 15 * tau**4 + 6 * tau**5  # minimum-jerk
            px = (1 - s) ** 2 * x0 + 2 * (1 - s) * s * cx + s * s * ex + self.rng.gauss(0, 0.6)
            py = (1 - s) ** 2 * y0 + 2 * (1 - s) * s * cy + s * s * ey + self.rng.gauss(0, 0.6)
            pts.append((px, py, mt / n))
        if over:
            corr = self.rng.uniform(110, 240)
            for i in range(1, 5):
                pts.append((ex + (tx - ex) * i / 4, ey + (ty - ey) * i / 4, corr / 4))
        return pts

    def keys(self, text):
        gaps, prev = [], None
        for ch in text:
            kd = _kdist(prev, ch) if prev else 1.0
            gaps.append((self.iki + 18 * (kd or 1)) * math.exp(self.rng.gauss(0, 0.28)))
            prev = ch
        return gaps

    def click(self, tg):
        if self.mode in ("keyboard_only", "screen_reader"):
            for _ in range(self.rng.randint(1, 7)):  # Tab to the control
                self.t += self.rng.uniform(140, 420) * (1.6 if self.mode == "screen_reader" else 1)
                self.emit("keydown", key_class="tab", key_dist=None)
                if self.mode == "screen_reader" and self.rng.random() < 0.3:
                    self.t += self.rng.uniform(400, 1500)
            self.t += self.rng.uniform(150, 400)
            self.emit("keydown", key_class="enter", key_dist=None)
        super().click(tg)

    def scrolls(self):
        if self.mode in ("keyboard_only", "screen_reader") or self.rng.random() < 0.5:
            return
        rate = max(0.3, 1.2 * (1 + 0.3 * self.speed))
        for _ in range(self.rng.randint(4, 10)):
            self.t += 1000 / rate * math.exp(self.rng.gauss(0, 0.3)) / 4
            self.emit("scroll", scroll_y=self.rng.randint(0, 600))


# ----------------------------------------------------------------------------- scripted bots
class ScriptedBot(Actor):
    label = "scripted_bot"

    def __init__(self, rng, tool: str):
        super().__init__(rng)
        self.framework = tool
        stealth = rng.random() < 0.3
        self.meta["webdriver"] = not stealth
        if not stealth and rng.random() < 0.7:
            self.meta["user_agent"] = self.meta["user_agent"].replace("Chrome/", "HeadlessChrome/")
        self.trusted = not (tool == "selenium" and rng.random() < 0.3)

    def pause(self, step):
        return self.rng.uniform(10, 250)

    def move(self, tx, ty, w):
        if self.framework == "puppeteer" and self.rng.random() < 0.5:
            return None
        return [(tx, ty, self.rng.uniform(1, 6))]  # a single synthetic move right before the click

    def keys(self, text):
        if self.framework in ("puppeteer", "selenium"):
            return [self.rng.uniform(0.5, 12) for _ in text]
        return None

    def run(self, steps):
        if self.framework == "httpx":
            self.meta = {"user_agent": "python-httpx/0.27", "webdriver": False}
            return {"events": [], "meta": self.meta}
        return super().run(steps)


# ----------------------------------------------------------------------------- hard mode (no artefacts)
class Mimic(Actor):
    """ghost-cursor style: Bezier paths, Fitts-timed moves, overshoot; random pauses and typing."""
    label = "scripted_bot"
    hard_mode = True
    framework = "ghost-cursor"

    def __init__(self, rng):
        super().__init__(rng)
        self.speed_mult = {"pointer": rng.uniform(0.6, 1.8), "type": rng.uniform(0.4, 2.5)}  # independent

    def pause(self, step):
        return self.rng.uniform(300, 2500)

    def move(self, tx, ty, w):
        d = math.hypot(tx - self.x, ty - self.y)
        if d < 3:
            return None
        mt = (0 + 2 * 100 * math.log2(d / max(w, 4) + 1) / 2) * self.speed_mult["pointer"] + self.rng.uniform(80, 200)
        ex, ey = tx + self.rng.gauss(0, w / 3), ty + self.rng.gauss(0, w / 3)
        c1 = (self.x + (tx - self.x) * 0.3 + self.rng.gauss(0, 60), self.y + (ty - self.y) * 0.3 + self.rng.gauss(0, 60))
        c2 = (self.x + (tx - self.x) * 0.7 + self.rng.gauss(0, 60), self.y + (ty - self.y) * 0.7 + self.rng.gauss(0, 60))
        pts, n, x0, y0 = [], max(3, int(mt / 16)), self.x, self.y
        for i in range(1, n + 1):
            s = i / n
            px = (1 - s) ** 3 * x0 + 3 * (1 - s) ** 2 * s * c1[0] + 3 * (1 - s) * s * s * c2[0] + s**3 * ex
            py = (1 - s) ** 3 * y0 + 3 * (1 - s) ** 2 * s * c1[1] + 3 * (1 - s) * s * s * c2[1] + s**3 * ey
            pts.append((px, py, mt / n))
        pts.append((tx, ty, self.rng.uniform(60, 150)))
        return pts

    def keys(self, text):
        return [self.rng.uniform(50, 250) * self.speed_mult["type"] for _ in text]

    def scrolls(self):
        if self.rng.random() < 0.4:
            for _ in range(self.rng.randint(3, 8)):
                self.t += self.rng.uniform(5, 40)
                self.emit("scroll", scroll_y=self.rng.randint(0, 600))


class Replay(Human):
    """Replays recorded human traces on a different layout: motion looks human, but timing and
    typing were recorded against another page and another text."""
    label = "scripted_bot"
    hard_mode = True
    framework = "trace-replay"

    def __init__(self, rng):
        super().__init__(rng, "mouse")
        self.src = Human(random.Random(rng.random()), "mouse")

    def pause(self, step):
        return self.rng.choice([700, 900, 1300, 2100, 3400]) * math.exp(self.rng.gauss(0, 0.2))  # recorded, not page-driven

    def reading(self):
        return self.rng.uniform(0, 3000)

    def move(self, tx, ty, w):
        path = self.src.move(tx + self.rng.uniform(-300, 300), ty + self.rng.uniform(-200, 200), w)
        if not path:
            return None
        sx, sy = path[-1][0], path[-1][1]
        # retarget: shift the recorded path to end on the new target, keep its timing
        return [(x + (tx - sx) * i / len(path), y + (ty - sy) * i / len(path), dt) for i, (x, y, dt) in enumerate(path, 1)]

    def keys(self, text):
        return self.src.keys(_text(self.rng, "letters", len(text)))  # timing from another text


class OSLevel(Actor):
    """pyautogui / xdotool: real OS pointer, trusted events, fixed-duration tweened moves."""
    label = "scripted_bot"
    hard_mode = True
    framework = "os-level"

    def __init__(self, rng):
        super().__init__(rng)
        self.dur = rng.uniform(150, 500)
        self.interval = rng.uniform(40, 130)
        self.sleep = rng.choice([500, 1000, 1500, 2000])

    def pause(self, step):
        return self.sleep + self.rng.uniform(0, 60)

    def move(self, tx, ty, w):
        n, pts, x0, y0 = max(3, int(self.dur / 16)), [], self.x, self.y
        for i in range(1, n + 1):
            s = i / n
            s = s * s * (3 - 2 * s) if self.rng.random() < 0.5 else s
            pts.append((x0 + (tx - x0) * s, y0 + (ty - y0) * s, self.dur / n))
        return pts

    def keys(self, text):
        return [self.interval + self.rng.uniform(0, 5) for _ in text]


# ----------------------------------------------------------------------------- LLM agents
class LLMAgent(Actor):
    """browser-use / Playwright MCP style: inference pauses scale with the serialized DOM."""
    label = "llm_agent"

    def __init__(self, rng, framework: str = "browser-use", hard: bool = False):
        super().__init__(rng)
        self.framework = framework
        self.hard_mode = hard
        self.base = rng.uniform(600, 1600)
        self.tps = rng.uniform(900, 3500)  # tokens per second of prompt processing
        self.batch = rng.uniform(0.15, 0.5)
        if not hard and rng.random() < 0.6:
            self.meta["webdriver"] = True
        self.mimic = Mimic(rng) if hard else None

    def context_tokens(self) -> float:
        return self.page_stats.get("dom_tokens", 5000)

    def pause(self, step):
        if self.rng.random() < self.batch and not self.new_page:
            return self.rng.uniform(20, 140)  # several actions from one model call
        return (self.base + self.context_tokens() / self.tps * 1000) * math.exp(self.rng.gauss(0, 0.15))

    def move(self, tx, ty, w):
        if self.mimic:
            self.mimic.x, self.mimic.y = self.x, self.y
            return self.mimic.move(tx, ty, w)
        return None if self.rng.random() < 0.6 else [(tx, ty, self.rng.uniform(1, 5))]

    def keys(self, text):
        if self.mimic:
            return self.mimic.keys(text)
        return None


class StagehandAgent(LLMAgent):
    """Unseen framework (test only): observes an accessibility-tree summary, so its pauses track
    visible content and the number of controls rather than raw DOM size; acts in batches."""

    def __init__(self, rng):
        super().__init__(rng, "stagehand", hard=rng.random() < 0.4)
        self.base = rng.uniform(1800, 3200)

    def context_tokens(self) -> float:
        return self.page_stats.get("visible_words", 200) * 3.2 + self.page_stats.get("choices_on_screen", 20) * 40


HUMAN_MODES = [("mouse", 0.55), ("touchpad", 0.15), ("touch", 0.15), ("keyboard_only", 0.08), ("screen_reader", 0.07)]


def make(segment: str, rng: random.Random, kind: str = "payment") -> dict:
    """One simulated stream for a segment."""
    if segment == "human":
        mode = rng.choices([m for m, _ in HUMAN_MODES], [w for _, w in HUMAN_MODES])[0]
        a = Human(rng, mode)
        extra = {"input_mode": mode, "device": "android" if mode == "touch" else "desktop"}
    elif segment == "scripted":
        a = ScriptedBot(rng, rng.choice(["playwright", "puppeteer", "selenium", "httpx"]))
        extra = {}
    elif segment == "hard":
        a = rng.choice([Mimic, Replay, OSLevel])(rng)
        extra = {}
    elif segment == "llm":
        a = LLMAgent(rng, rng.choice(["browser-use", "playwright-mcp"]), hard=rng.random() < 0.35)
        extra = {}
    elif segment == "stagehand":
        a = StagehandAgent(rng)
        extra = {}
    else:
        raise ValueError(segment)
    out = a.run(task(rng, kind))
    return {"label_class": a.label, "framework": a.framework, "hard_mode": a.hard_mode, "provenance": "simulated",
            "input_mode": extra.get("input_mode", "automation"), "device": extra.get("device", "desktop"), **out}
