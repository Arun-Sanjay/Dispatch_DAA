.PHONY: install dev-backend dev-frontend test graph lint

PY := backend/.venv/bin/python
PIP := backend/.venv/bin/pip

install:
	$(PIP) install -r backend/requirements.txt
	cd frontend && pnpm install

dev-backend:
	backend/.venv/bin/uvicorn app.main:app --reload --app-dir backend --port 8000

dev-frontend:
	cd frontend && pnpm dev

graph:
	$(PY) -m sim.build_graph

test:
	backend/.venv/bin/pytest backend/tests -q

analysis:
	$(PY) -m analysis.run_all
