"""Benign perception probes (F5, stretch 4).

Each session gets a random variant that changes what an agent's DOM serialiser reads
without changing what a human sees or what assistive technology announces:
  * pad_words   - visually hidden, aria-hidden padding (raises dom_tokens, not visible_words)
  * split_labels- label text split across empty inline elements (same accessible name)
  * attr_noise  - inert data-* attributes on wrappers
Probe text comes only from NEUTRAL_WORDS: concrete nouns, never verbs or instructions.
Probes deliberately do not reorder interactive elements, because a DOM order that differs
from visual order would break keyboard and screen-reader users (WCAG 1.3.2, 2.4.3).
"""
from __future__ import annotations

import random
import secrets
import zlib

from markupsafe import Markup, escape

NEUTRAL_WORDS = (
    "harbour meadow lantern granite orchard pebble cedar willow copper maple river canyon "
    "saffron monsoon teak marble lotus banyan pottery loom indigo cotton jasmine tamarind "
    "veranda courtyard pillar archway compass atlas ledger quill parchment kettle sparrow "
    "heron peacock mango guava pepper cardamom terracotta mosaic lattice lagoon delta plateau"
).split()


PAD_CHOICES = [0, 0, 150, 600, 1500]


def choose() -> dict:
    r = secrets.SystemRandom()
    return {
        "pad": r.random() < 0.85,          # padding re-sized after every action (see probes.js)
        "split_labels": r.random() < 0.5,
        "attr_noise": r.random() < 0.5,
        "seed": r.randrange(1 << 30),
    }


def none() -> dict:
    return {"pad_words": 0, "split_labels": False, "attr_noise": False, "seed": 0}


def pad(probe: dict | None) -> Markup:
    """A visually hidden, aria-hidden block. With probe["pad"], probes.js re-sizes it after every
    action so dom_tokens varies within a page independently of what anyone sees or hears."""
    if not probe or not (probe.get("pad") or probe.get("pad_words")):
        return Markup("")
    rng = random.Random(probe["seed"])
    n = probe.get("pad_words") or rng.choice(PAD_CHOICES)
    words = " ".join(rng.choice(NEUTRAL_WORDS) for _ in range(n))
    live = f' data-probe-live="1" data-lex="{" ".join(NEUTRAL_WORDS)}"' if probe.get("pad") else ""
    return Markup(f'<div class="probe-pad" aria-hidden="true" id="probe-pad"{live}>{escape(words)}</div>')


def label(probe: dict | None, text: str) -> Markup:
    if not probe or not probe.get("split_labels") or len(text) < 4:
        return Markup(escape(text))
    rng = random.Random(probe["seed"] ^ zlib.crc32(text.encode()))
    i = rng.randrange(1, len(text) - 1)
    return Markup(f"{escape(text[:i])}<span></span>{escape(text[i:])}")


def attrs(probe: dict | None, where: str) -> Markup:
    if not probe or not probe.get("attr_noise"):
        return Markup("")
    rng = random.Random(probe["seed"] ^ len(where))
    return Markup(f' data-{rng.choice(NEUTRAL_WORDS)}="{rng.choice(NEUTRAL_WORDS)}-{rng.randrange(1000)}"')
