PY ?= .venv/bin/python
PORT ?= 8000

.PHONY: setup seed run test e2e clean

setup:
	uv venv -q .venv && uv pip install -q --python $(PY) -e ".[dev]"

seed:
	$(PY) -m sutradhar.seed --reset

run:
	$(PY) -m uvicorn sutradhar.web:app --port $(PORT) --no-access-log

test:
	$(PY) -m pytest -q

# Browser end-to-end flow (needs the server running on $(PORT)).
e2e:
	BASE=http://localhost:$(PORT) node e2e/flow.js

clean:
	rm -rf var .pytest_cache
