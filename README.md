# DispatchPulse

**A survival-optimal emergency dispatch engine — DAA experiential-learning project.**

A live 911 command center that decides *which ambulance goes to which call, and who waits*, by
maximizing expected **lives saved** — not distance — and visibly proves where optimal allocation
becomes computationally intractable.

- **The spine:** the per-instant assignment is polynomial (Hungarian, O(n³)); the *online sequential*
  dispatch problem is an intractable MDP. The project demonstrates both, empirically.
- **The objective:** `value(u,c) = severity_weight(c) × S_c(response_time) × compatibility(u,c)`,
  with clinical survival-decay curves (Valenzuela model for cardiac arrest).
- **The demo:** a tactical-operations-center UI where the survival-optimal engine visibly out-saves a
  naive nearest-available dispatcher during a mass-casualty surge — plus a live **Algorithm-Scope**
  that animates the algorithms (Dijkstra wavefront, branch-and-bound tree, Hungarian matrix) running.

## Stack

| | |
|---|---|
| Frontend | Vite · React 19 · TypeScript · Tailwind v4 · MapLibre GL + deck.gl · Motion · Tone.js · Zustand · Observable Plot · React Flow |
| Backend | Python 3.12+ · FastAPI · NumPy/SciPy · NetworkX/OSMnx · hand-implemented DAA algorithms |
| Analysis | pandas · matplotlib/seaborn → publication figures |

> **DAA marks rule:** Dijkstra, Floyd-Warshall, Hungarian, branch-and-bound, brute-force, greedy,
> 0/1 knapsack, DFS/BFS, topological sort, counting sort, Prim's, min-cost max-flow are **all
> hand-implemented** in `backend/algorithms/`. SciPy/NetworkX exist only to unit-test our code.

## Quick start

```bash
# Backend (port 8000)
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
backend/.venv/bin/uvicorn app.main:app --reload --app-dir backend --port 8000

# Frontend (port 5173)
cd frontend && pnpm install && pnpm dev
```

Then open http://localhost:5173.

## Using the console

- **▶ RUN DEMO** — a clean, narrated guided tour: calls arrive one at a time (watch each
  dispatch decision), then a mass-casualty surge where the survival-optimal engine pulls
  ahead of the naïve one on lives saved.
- **⊕ PLACE CALL** — click anywhere on the map to drop your own call; pick the severity
  (Echo…Omega) from the toolbar. Build your own scenario.
- **⚠ PILEUP / FIRE** — inject a mass-casualty surge or a structure fire.
- **CLEAR** — stop ambient calls for a clean slate; **↺** starts a fresh shift.
- **ENGINE · OPTIMAL / NAIVE** — switch the live map between the two dispatchers (both run
  in parallel on the same calls; the bottom bar shows both tallies).
- **◇ SCOPE** — open the Algorithm-Scope to watch Dijkstra's wavefront, the branch-and-bound
  tree, the Hungarian matrix, knapsack DP, Floyd–Warshall, and the live solver race.
- The **DISPATCH LOG** (bottom-left) explains every decision in plain language.

## Layout

```
backend/   FastAPI app, discrete-event sim, hand-coded algorithms (the graded core), policies
frontend/  Vite/React command-center UI, deck.gl map, Algorithm-Scope, sound
analysis/  offline experiment runners → docs/figures
data/      cached Bangalore road graph, stations, scenarios
docs/      report assets + the 5 experiments
```

See [`dispatchpulse.md`](./dispatchpulse.md) for the full project brief and
[`docs/`](./docs) for the analysis write-up.
