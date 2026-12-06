PY ?= .venv/bin/python
PORT ?= 8000
DEVPORT ?= 8100

.PHONY: setup seed run pitch test e2e fast collect dataset train onnx eval models clean

setup:
	uv venv -q .venv && uv pip install -q --python $(PY) -e ".[dev]"
	cd generators/node && npm install --silent

seed:
	$(PY) -m sutradhar.seed --reset

run:
	$(PY) -m uvicorn sutradhar.web:app --port $(PORT) --no-access-log

# Presenter view: 25-minute run-of-show at http://localhost:$(PORT)/pitch
pitch: run

test:
	$(PY) -m pytest -q

# Browser end-to-end flow (needs the server running on $(PORT)).
e2e:
	BASE=http://localhost:$(PORT) node e2e/flow.js

# Rust hot path (actor features, mandate monitor) built into the venv.
fast:
	cd fastpath && VIRTUAL_ENV=$(CURDIR)/.venv ../.venv/bin/maturin develop --release -q

# Real-browser sessions (Playwright, Puppeteer, ghost-cursor, agent harnesses, OS-level input)
# against a dev server; appends to data/streams/real/. Takes about 30 minutes.
collect:
	SUTRADHAR_DEV=1 SUTRADHAR_VAR=var/gen $(PY) -m uvicorn sutradhar.web:app --port $(DEVPORT) --no-access-log & \
	  sleep 4; BASE=http://localhost:$(DEVPORT) ./generators/collect.sh; kill %1
	gzip -kf data/streams/real/*.jsonl

dataset:
	$(PY) -m sutradhar.gen.build

train:
	$(PY) -m sutradhar.train

onnx:
	$(PY) -m sutradhar.export_onnx

eval:
	$(PY) -m sutradhar.evaluate

# Full model pipeline from collected streams to results/results.md.
models: dataset train onnx eval

clean:
	rm -rf var .pytest_cache
