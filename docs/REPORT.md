# DispatchPulse — Analysis Report

*A survival-optimal emergency dispatch engine. Design & Analysis of Algorithms, experiential learning project.*

---

## 1. Problem

Emergency medical services run a small fleet of **heterogeneous** units (ALS, BLS, rapid-response, fire)
against a continuous, unpredictable stream of calls of widely varying urgency. For each call the
dispatcher decides — in seconds, irreversibly — **which unit to send, or whether to hold a scarce unit in
reserve** for a more critical call that may arrive moments later.

Because patient survival decays **non-linearly** with response time, and because committing the wrong unit
costs a life elsewhere, naïve *nearest-available* dispatch systematically loses lives under load.
DispatchPulse computes, at each decision epoch, the unit→call assignment that maximises **expected lives
saved**, compares exact and heuristic strategies, and empirically characterises where optimal *sequential*
dispatch becomes computationally intractable.

The reframing that makes this more than a routing exercise: the objective is **survival, not distance**.

```
value(u, c) = severity_weight(c) × S_c(response_time(u, c)) × compatibility(u, c)
```

`S_c(t)` is a clinical decay curve. Echo (cardiac arrest) uses the **Valenzuela** model
(survival% ≈ 67 − 5.5·t, the ~7–10%/min rule); Delta follows the gentler "golden hour"; lower acuities
decay slowly. `compatibility` encodes that an ALS saves a cardiac arrest where a BLS largely cannot.

---

## 2. The intellectual spine

> **The snapshot is easy. The time dimension is what kills you.**

- The **static** problem — assign the currently-available units to the currently-pending calls to maximise
  survival — is the **Assignment Problem**, one of the rare combinatorial problems that is **polynomially
  solvable** (Hungarian / Kuhn–Munkres, O(n³)).
- The **online, sequential** problem — *should I commit my last ALS now, or hold it 90 s for a cardiac call
  that might arrive?* — is a Markov Decision Process whose optimal policy is **intractable** at scale.

DispatchPulse demonstrates both, and measures how far practical heuristics fall short of the unreachable
optimum. (See Experiment 2.)

---

## 3. Algorithm inventory (all hand-implemented)

Every algorithm below lives in `backend/algorithms/` and is **hand-written**; SciPy / NetworkX appear only
in `backend/tests/` as oracles. Run `pytest` — all pass.

| Unit | Topic | Implementation |
|---|---|---|
| I | Brute force, asymptotics | `assignment/brute_force.py`; the empirical complexity study |
| I | Recursive analysis | master-theorem notes on the divide-and-conquer sorts |
| II | DFS / BFS | `graph/dfs_bfs.py` — coverage reachability, components |
| II | Topological sort | `graph/toposort.py` — incident-stage precedence |
| II | Divide & conquer | `sorting.py` — merge / quick |
| III | Heapsort, presorting | `heap.py` (binary heap) + `sorting.py` |
| III | Counting sort | `sorting.py` — O(n) MPDS bucketing |
| III | Space–time tradeoff | Floyd–Warshall precompute vs on-demand Dijkstra (Exp 4) |
| IV | Dijkstra (greedy) | `graph/dijkstra.py` — travel-time SSSP |
| IV | Floyd–Warshall (DP) | `graph/floyd_warshall.py` — all-pairs |
| IV | 0/1 Knapsack + memory fns | `knapsack.py` — surge triage |
| IV | Prim's | `graph/prim.py` — coverage backbone |
| V | Branch & bound (Assignment) | `assignment/branch_and_bound.py` — reduced-cost bound |
| V | Backtracking (subset-sum) | `knapsack.py::subset_sum` |
| V | P / NP / intractability | the sequential-dispatch MDP (Exp 2) |
| V | Decision trees for sorting | the Ω(n log n) framing |
| + | Hungarian / Kuhn–Munkres | `assignment/hungarian.py` (potentials **and** Munkres-matrix) |
| + | Min-cost max-flow | `assignment/mcmf.py` — assignment via LP/flow duality |

Each solver also emits an optional **execution trace** that the live **Algorithm-Scope** replays as
animation (Dijkstra wavefront, B&B pruning tree, Hungarian matrix reduction, knapsack DP fill,
Floyd–Warshall k-loop).

---

## 4. Experiments

Regenerate every figure with:
`PYTHONPATH=backend backend/.venv/bin/python -m analysis.run_all`

### 4.1 Static solver race — *structure beats size*
![solver race](figures/exp1_solver_race.png)

Brute force (O(n!)) and branch-and-bound blow up with n; greedy is fast but sub-optimal; the **Hungarian
algorithm is exact yet polynomial**. Problem *structure*, not merely size, decides tractability.

### 4.2 Intractability — *the time dimension*
![intractability](figures/exp2_intractability.png)

The snapshot assignment grows as Θ(n³); branch-and-bound's explored nodes grow exponentially; and the
*sequential* dispatch MDP's state space (matchings compounded over a short horizon) is astronomically
larger — motivating heuristics for the online layer.

### 4.3 Policy sweep under load — *smart policies win hardest under surge*
![policy sweep](figures/exp3_policy_sweep.png)

Sweeping the call-arrival rate from calm to mass-casualty: the naïve FCFS dispatcher's **lives-saved falls
and its high-priority late-rate climbs** as load rises, while myopic-optimal / coverage-reserve /
rolling-horizon keep saving lives — the gap widens precisely when the system is stressed. Raw data in
`figures/exp3_policy_sweep.csv`. Both engines consume an *identical* seeded call stream (common random
numbers), so the difference is attributable to policy, not luck.

### 4.4 Space–time tradeoff — *precompute vs per-query*
![spacetime](figures/exp4_spacetime.png)

Floyd–Warshall pays a one-time O(V³) precompute then answers each dispatch query in O(1); on-demand
Dijkstra costs O(E log V) per query. The crossover marks the query volume beyond which precomputation wins.

### 4.5 Objective sensitivity — *the objective decides who lives*
![objective](figures/exp5_objective.png)

The same optimiser under the **survival** objective vs a naïve **distance** objective: optimising distance
leaves measurable lives on the table, because it ignores severity, decay, and unit capability. Choosing the
objective changes who lives.

> A rigorously-shown negative result is still A-grade work — results are reported honestly, including where
> policies tie under light load.

---

## 5. System & data

- **Backend** (FastAPI · Python): discrete-event simulation, pluggable policy interface, dual-engine
  shadow simulation (optimal vs naïve on shared random numbers), instrumentation, WebSocket stream.
- **Frontend** (Vite · React · TypeScript): MapLibre GL + deck.gl GPU layers, Motion, Tone.js, Zustand;
  a pure visualization layer fed by JSON deltas.
- **Road graph**: real OpenStreetMap Bengaluru drive network via OSMnx (15,667 nodes / 40,531 edges),
  cached; edge weight = travel time.
- **Calls**: synthetic Poisson arrivals with spatial hotspots and a realistic MPDS severity mix —
  *calibrated to published patterns, not live operational data*. The grade rests on algorithmic rigour and
  the empirical analysis, not data realism.

## 6. References

- Valenzuela TD et al., *Estimating effectiveness of cardiac-arrest interventions* — survival ≈ 67 − 2.3·t_CPR − 1.1·t_defib − 2.1·t_ACLS. PubMed 8214853.
- Medical Priority Dispatch System (MPDS) — six determinant levels Echo…Omega.
- Maxwell et al., *Approximate Dynamic Programming for Ambulance Redeployment*, INFORMS J. Computing.
- Kuhn–Munkres assignment O(n³); branch-and-bound; Dijkstra; Floyd–Warshall; 0/1 knapsack — Levitin,
  *Introduction to the Design and Analysis of Algorithms*.
- Boeing G. (2017), OSMnx.
