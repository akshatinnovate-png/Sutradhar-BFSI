#!/usr/bin/env bash
# Collect the real-browser part of the dataset against a dev server (see docs/DATA.md).
set -euo pipefail
cd "$(dirname "$0")/node"
W=${WORKERS:-3}
WORKERS=$W node run_bots.js playwright ${N_PLAYWRIGHT:-60}
WORKERS=$W node run_bots.js puppeteer ${N_PUPPETEER:-60}
WORKERS=$W node run_bots.js ghost ${N_GHOST:-50}
WORKERS=$W node run_bots.js agent ${N_AGENT:-80}
WORKERS=$W node run_bots.js agent-hard ${N_AGENT_HARD:-40}
WORKERS=$W node run_bots.js stagehand ${N_STAGEHAND:-40}
cd ..
../.venv/bin/python -W ignore os_level.py ${N_OS:-40}
