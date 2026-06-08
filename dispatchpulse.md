# DispatchPulse
### A survival-optimal emergency dispatch engine — DAA Experiential Learning Project

> **One line:** A live 911 command center that decides *which ambulance goes to which call, and who waits*, by maximizing expected lives saved — not distance — and visibly proves where optimal allocation becomes computationally intractable.

---

## 0. Why this beats every routing project

Every "delivery optimizer" collapses to **TSP with a costume on** — *find the shortest path through points*. DispatchPulse is a different animal: an **assignment + triage + online-scheduling** problem. The question isn't "what's the shortest route" — it's *"given a stream of emergencies of different urgency and a limited fleet of heterogeneous units, who do I send where, and who do I make wait?"*

The differentiator is the **objective function**. Routing minimizes kilometres. DispatchPulse maximizes **survival**, modeled on real clinical decay curves. The moment your objective is "expected lives saved" instead of "distance," the problem stops sounding like a class exercise and starts sounding like something a real EMS service needs. That single reframing is what answers a problem-statement-first professor.

This is also a **recognized operations-research problem** (ambulance dispatch & redeployment). That's a strength, not a weakness — it means the problem is real and defensible. We are *applying classical algorithmic paradigms to a known hard problem*, not claiming to have invented it.

---

## 1. The problem statement (proposal-ready)

> Emergency medical services operate a small fleet of heterogeneous units (advanced life support ambulances, basic life support ambulances, fire engines, rapid-response vehicles) against a continuous, unpredictable stream of emergency calls of widely varying urgency. For each incoming call the dispatcher must decide — in seconds and irreversibly — which unit to send, or whether to *hold* a scarce unit in reserve for a more critical call that may arrive moments later. Because patient survival decays non-linearly with response time, and because committing the wrong unit to a minor call can cost a life elsewhere, naive "nearest-available" or "first-come-first-served" dispatch systematically loses lives under load. **DispatchPulse** is a dispatch-optimization engine that, at each decision epoch, computes the unit-to-call assignment maximizing total expected survival, compares exact and heuristic allocation strategies, and empirically characterizes the point at which optimal sequential dispatch becomes computationally intractable.

---

## 2. The core insight — survival as the objective function

This is the intellectual spine of the project and the thing that makes it un-generic.

For each call `c`, define a **survival function** `S_c(t)` that decays with response time `t` (minutes from call to unit arrival). The decay slope depends on the call type:

- **Cardiac arrest / Echo-level** calls follow a steep, well-documented decline. The peer-reviewed Valenzuela "graphic model" gives an explicit equation:

  ```
  survival(%) = 67 − 2.3·t_CPR − 1.1·t_defib − 2.1·t_ACLS
  ```

  i.e. ~67% baseline if everything happens instantly, declining by the sum of those slopes (~5.5%/min untreated). The widely cited rule of thumb is that survival from sudden cardiac arrest drops **7–10% for every minute** that defibrillation is delayed.

- **Trauma / Delta** calls follow a gentler curve (the "golden hour" intuition).
- **Charlie / Bravo / Alpha** calls decay slowly or not at all.

The **dispatch value** of sending unit `u` to call `c`:

```
value(u, c) = severity_weight(c) × S_c( response_time(u, c) ) × compatibility(u, c)
```

where `response_time(u,c)` comes from a shortest-path computation on the real road graph, and `compatibility` encodes whether the unit type can serve the call (an ALS unit for cardiac, a fire engine for fires, etc.).

**The objective:** choose the assignment that maximizes `Σ value(u, c)` — i.e. the *marginal lives saved*. This nonlinear, type-aware objective is why "send the nearest unit" is provably wrong, and why the optimization is interesting.

### Triage model (authentic, citable)
Calls are classified using the real **Medical Priority Dispatch System (MPDS)** six-level scheme — the standard used by dispatch centers worldwide:

| Level | Meaning | Survival decay | Example |
|---|---|---|---|
| **ECHO** | Immediate life threat (cardiac/respiratory arrest) | Steepest (7–10%/min) | Cardiac arrest |
| **DELTA** | Life-threatening | Steep | Major trauma, anaphylaxis |
| **CHARLIE** | Potentially life-threatening | Moderate | Chest pain, fainting >50y |
| **BRAVO** | Moderate, urgent | Low | Allergic reaction, fractures |
| **ALPHA** | Low priority, stable | Negligible | Minor injuries, abdominal pain |
| **OMEGA** | Referral / non-emergency | None | Interfacility transfer |

---

## 3. The algorithmic heart (DAA core)

### 3.1 The elegant insight professors love
The **static snapshot** (assign the currently-available units to the currently-pending calls to maximize survival) is the **Assignment Problem** — and it is the rare combinatorial problem that is **polynomially solvable** (Hungarian algorithm, O(n³)).

But the **online, sequential** version — *should I dispatch my last ALS unit now, or hold it for a cardiac call that might arrive in 90 seconds?* — is a Markov Decision Process whose optimal policy is **intractable** at scale.

So the headline DAA narrative writes itself:

> **The snapshot is easy. The time dimension is what kills you.**

You demonstrate that the per-instant assignment is solvable optimally and fast, then demonstrate that solving the *sequential* problem optimally explodes — which is exactly why real systems (and DispatchPulse) use heuristics, and why measuring how far those heuristics fall short is the whole analysis.

### 3.2 Exact-vs-heuristic, the A-grade lever
For the static assignment, implement and race **four** solvers of increasing sophistication:

| Solver | Complexity | Role | Syllabus unit |
|---|---|---|---|
| Brute-force permutation | O(n!) | Ground-truth optimum for n ≤ 8 | I |
| Branch-and-bound (reduced-cost lower bound) | Exponential worst case | The syllabus exact method; show the pruning tree | V |
| Hungarian (Kuhn-Munkres) | O(n³) | The *surprise*: exact **and** polynomial | (modern) |
| Greedy severity-first | O(n log n) | Fast heuristic baseline | I / IV |

The pedagogical punch: **branch-and-bound explodes, Hungarian stays polynomial** — a live demonstration that problem *structure* (not just problem size) determines tractability. This is a more sophisticated point than the usual "TSP is slow."

### 3.3 The online policy layer (the genuinely hard part)
Compare dispatch *policies* over a full simulated shift:

1. **FCFS / nearest-available** — the naive baseline real-world default.
2. **Myopic-optimal** — solve each snapshot's assignment optimally, no lookahead.
3. **Coverage-aware reserve** — refuse to commit the last ALS unit to a low-severity call if it leaves a zone uncovered within the critical response window (uses a coverage model).
4. **Rolling-horizon** — re-solve assignment over a short demand-forecast window (a practical approximation of the intractable optimal policy).

The experiment: sweep the **call-arrival rate** from calm to mass-casualty surge and measure lives saved and high-priority-late-call rate per policy. **Result you'll get:** smart policies save the most lives *precisely when the system is stressed* — the surge is where myopic dispatch hemorrhages lives.

### 3.4 Full syllabus coverage map

| Unit | Topic | Where it lives in DispatchPulse |
|---|---|---|
| **I** | Brute force, asymptotic analysis | Brute-force assignment ground truth; the entire empirical complexity study; selection/bubble sort as the naive dispatcher's triage |
| **I** | Mathematical analysis of recursive algorithms | Master-theorem analysis of the divide-and-conquer pieces |
| **II** | DFS / BFS | **Coverage analysis** — which demand zones are reachable within the 8-minute window from current unit positions; connected-component analysis of the response network |
| **II** | Topological sort | Multi-stage incident precedence (fire controlled → medical enters) |
| **II** | Divide & conquer (merge/quick sort) | Sorting calls and units in the priority pipeline |
| **III** | Heapsort / presorting | The **triage queue** is a max-heap keyed by (severity, decay-rate, wait-time) |
| **III** | Sorting by counting | O(n) bucketing of calls into the six MPDS levels |
| **III** | Space-time tradeoff | **Floyd-Warshall precompute vs. on-demand Dijkstra** — crossover by query volume |
| **IV** | Dijkstra (greedy) | Shortest **travel time** from each unit to each call → feeds response time → feeds survival |
| **IV** | Floyd-Warshall (DP) | All-pairs station↔zone transit matrix, precomputed for O(1) dispatch-time lookup |
| **IV** | 0/1 Knapsack + memory functions | **Surge triage**: when units < calls, which subset of calls to commit scarce ALS units to, to maximize lives saved under capacity |
| **IV** | Prim's | Minimum-cost backbone for the coverage/redeployment network |
| **V** | Branch-and-bound — **Assignment Problem** | The exact unit→call matching (named directly in the syllabus) |
| **V** | Backtracking (subset-sum) | Exact feasibility of the surge-triage subset selection |
| **V** | NP / NP-hard / P classes | The sequential dispatch MDP is intractable — the project's centerpiece intractability demonstration |
| **V** | Decision trees for sorting | The Ω(n log n) bound framing in the analysis chapter |

That is **all five units**, every one load-bearing.

### 3.5 Modern algorithms that make it genuinely good (beyond the syllabus)

- **Hungarian / Kuhn-Munkres** — best-in-class exact assignment (the polynomial surprise).
- **Min-cost max-flow** — alternative exact assignment via LP/flow duality; nice to show two roads to the same optimum.
- **Approximate Dynamic Programming / rollout policy** — what the real OR literature uses for the online layer; present as the "advanced engine."
- **Maximal-coverage models (MCLP/MEXCLP) + k-means** — proactive ambulance *redeployment* (repositioning idle units to maximize future coverage).
- **Lightweight Poisson demand forecasting** — feeds the rolling-horizon optimizer.

---

## 4. The UI — priority #1, built to win the room

> The demo is the deliverable. A professor remembers an image, not a complexity table. DispatchPulse should look like a **real emergency operations center**, not a student dashboard.

### 4.1 Aesthetic direction — "Tactical Operations Center"
A dark, high-contrast, mission-control aesthetic — calm, precise, instrument-grade. Think NORAD command center crossed with the restraint of Linear. Disciplined data density: every pixel earns its place, nothing decorative. The emotional register is *controlled tension* — this is a room where seconds cost lives, and the UI conveys that without shouting.

**Explicitly avoid:** generic SaaS look, purple-on-white gradients, Inter/Roboto, rounded friendly cards, emoji. This is instrumentation.

### 4.2 Design tokens

**Color — severity is the palette.** The six MPDS levels *are* the accent system, so color always means urgency:

```css
:root {
  /* Canvas — near-black, cool, layered */
  --bg-void:        #0A0E14;   /* app background */
  --bg-panel:       #121821;   /* elevated panels */
  --bg-panel-hi:    #161D28;   /* cards, raised surfaces */
  --border:         #1F2A38;   /* hairline separators */
  --grid-line:      #16202C;   /* map grid / subtle structure */

  /* Text */
  --text-primary:   #E6EDF3;
  --text-muted:     #8B98A9;
  --text-faint:     #56657A;

  /* Severity scale (Echo → Omega) */
  --echo:   #FF2D3B;   /* signal red — immediate life threat */
  --delta:  #FF7A1A;   /* amber-orange */
  --charlie:#FFC93C;   /* yellow */
  --bravo:  #38BDF8;   /* cyan */
  --alpha:  #34D399;   /* green */
  --omega:  #64748B;   /* slate grey */

  /* Engine identity (the comparison) */
  --engine-optimal: #2DD4BF;  /* teal — the survival-optimal engine */
  --engine-naive:   #6B7280;  /* grey — the naive dispatcher */

  /* Glow / state */
  --pulse-critical: 0 0 24px rgba(255,45,59,0.45);
  --scanline:       rgba(45,212,191,0.04);
}
```

**Typography — distinctive, on-theme, not generic:**
- **HUD / display:** `Chakra Petch` — a technical, faintly military typeface for headers, the clock, panel titles. Instantly reads "command center."
- **Body / UI labels:** `Geist` — clean, modern, characterful (not Inter).
- **Telemetry / data:** `JetBrains Mono` — every ID, timer, coordinate, metric, and countdown. Monospace is what makes numbers feel like instrumentation.

**Texture & depth:** a subtle scanline/grain overlay on the canvas; faint hex or grid pattern behind the map; dramatic shadows on elevated panels; a barely-there CRT vignette. Atmosphere, not noise.

### 4.3 Layout — the command-center grid

```
┌────────────────────────────────────────────────────────────────────────┐
│  HEADER  ▸ DISPATCHPULSE · live clock · shift timer · engine selector    │
├──────────────┬───────────────────────────────────────┬──────────────────┤
│ INCOMING     │                                       │  FLEET STATUS    │
│ CALL QUEUE   │          LIVE CITY MAP                 │  (unit roster)   │
│ (triage      │   (Bangalore, dark custom style)       │                  │
│  stack)      │                                       │  ▸ ALS-01  idle  │
│              │   • calls = pulsing severity dots      │  ▸ ALS-02  enrt  │
│ ▸ ECHO  02:14│   • units = vector markers, moving     │  ▸ FIRE-1  busy  │
│ ▸ DELTA 00:48│   • dispatch = animated routed line    │  ▸ BLS-03  idle  │
│ ▸ CHAR  01:33│   • coverage = faint reachability      │  battery/status  │
│              │     halos around idle units            │  gauges          │
├──────────────┴───────────────────────────────────────┴──────────────────┤
│  COMPARISON BAR  ▸ OPTIMAL [lives saved: 14] ░░░░░ vs NAIVE [9]  + Δ      │
└────────────────────────────────────────────────────────────────────────┘
```

- **Left rail — Triage Stack:** the live call queue rendered as a max-heap, each call a row color-coded by severity with a **countdown ring** showing its shrinking survival window (a depleting arc, red as it nears zero). New calls slide in with a pulse.
- **Center — Live Map:** MapLibre GL with a custom dark Bangalore style. Calls appear as **pulsing dots** in their severity color; units are crisp vector markers that **animate along real streets** when dispatched; idle units show a faint **coverage halo** (the DFS/BFS reachability set within 8 minutes). The routed dispatch line draws itself with an easing animation.
- **Right rail — Fleet Status:** every unit as a status card (idle / en route / on-scene / returning), type badge, and a live ETA. The roster reorders as states change.
- **Bottom — Comparison Bar:** the **money shot**. Two running tallies — the survival-optimal engine (teal) vs the naive dispatcher (grey) — with a live **lives-saved counter** and a divergence delta.

### 4.4 The wow moment — Mass-Casualty Surge
A single button: **"SIMULATE: Highway Pileup."** It fires **8 simultaneous calls** — several Echo/Delta — into the system, and runs **two dispatchers side by side in a shadow simulation:**

- The **naive** engine sends the nearest unit to each call in arrival order — and wastes an ALS unit on a sprained ankle while a cardiac arrest two zones over times out.
- The **optimal** engine triages, reserves ALS capacity for the Echo calls, and assigns to maximize total survival.

On screen: the map floods with pulsing dots, units stream out along Bangalore streets, survival rings deplete in real time, and the **lives-saved counters visibly diverge** — optimal pulling ahead as the naive engine lets patients code. That image — *people living or dying based on the algorithm* — is what the professor remembers.

### 4.5 Motion language
- **Orchestrated load:** panels stagger in (left rail → map → right rail → comparison bar), telemetry digits count up from zero.
- **Call arrival:** a sharp pulse + soft radial shockwave on the map at the call location; row slides into the triage stack.
- **Dispatch:** the route line draws with `ease-out`; the unit marker eases along it at a speed proportional to real travel time.
- **Survival rings:** smooth continuous depletion; a subtle red glow + faster pulse in the final 30 seconds.
- **Diverging counters:** numbers tick with a mechanical odometer feel (mono font); the leading engine gets a faint glow.
- Use **Motion (framer-motion)** for React; keep it high-impact and purposeful, never decorative jitter.

---

## 5. System architecture

```
┌─────────────────────────────┐         WebSocket          ┌──────────────────────────────┐
│  FRONTEND (Vite + React +TS)│ ◀───── live state stream ──▶│  BACKEND (FastAPI · Python)   │
│                             │                            │                              │
│  • MapLibre GL (dark style) │                            │  Simulation clock (tick/event)│
│  • Motion (animations)      │                            │  ├─ Call generator (Poisson)  │
│  • D3 (telemetry charts)    │      REST (config, runs)   │  ├─ Road graph (OSMnx/NetworkX)│
│  • Zustand (state)          │ ◀──────────────────────────▶│  ├─ Dijkstra / Floyd-Warshall │
│  • Tailwind (tokens above)  │                            │  ├─ Dispatch engines:         │
│                             │                            │  │   brute / B&B / Hungarian / │
│                             │                            │  │   greedy / coverage / RH    │
│                             │                            │  ├─ Knapsack surge-triage     │
│                             │                            │  └─ Instrumentation (metrics) │
└─────────────────────────────┘                            └──────────────────────────────┘
```

- **Backend (FastAPI + NumPy/SciPy):** a tick- or event-driven simulation. At each decision epoch it runs the selected policy, updates world state, and streams a delta to the UI over WebSocket. A **shadow simulation** runs a second policy in parallel for the comparison. `scipy.optimize.linear_sum_assignment` exists as a reference oracle, **but the team implements Hungarian / B&B / Dijkstra / Floyd-Warshall / knapsack themselves** — that's where the DAA marks are.
- **Frontend (Vite + React + TypeScript):** MapLibre GL for the map, Motion for animation, D3 for the analysis charts, Zustand for state, Tailwind wired to the tokens above.
- **Why a backend at all:** the heavy combinatorial solving and the road-graph shortest paths belong off the UI thread; the frontend stays a pure, buttery-smooth visualization layer.

---

## 6. Data model

- **Road graph:** OpenStreetMap Bangalore via **OSMnx** → a directed weighted graph (edge weight = travel time, optionally scaled by a time-of-day congestion factor since Bengaluru is one of the world's most congested cities).
- **Stations & units:** a configurable set of stations across Bangalore, each holding typed units (ALS, BLS, FIRE, RAPID). Each unit has state, location, and a service-time distribution.
- **Call stream (synthetic, calibrated):** Poisson arrivals with geographic hotspots; severity drawn from a realistic MPDS distribution (most calls Alpha/Bravo, few Echo); each call has type, location, arrival time, and a survival decay slope. **State clearly that data is synthesized and calibrated to published patterns**, not live operational data — expected and fine for a localhost demo.
- **Surge scenarios:** scripted events (highway pileup, building fire) that inject correlated bursts of high-severity calls — the demo triggers.

---

## 7. The analysis chapter (what actually earns the grade)

Ship these five experiments with measured plots — this is the difference between a B implementation and an A analysis:

1. **Static solver race:** runtime vs. n for brute-force / B&B / Hungarian / greedy. *Headline:* B&B explodes, Hungarian stays polynomial — structure beats size.
2. **Intractability demonstration:** show the sequential optimal policy's state space blowing up combinatorially → motivate heuristics. The P/NP/MDP discussion, made concrete.
3. **Policy sweep under load:** lives-saved and late-call-rate for FCFS / myopic / coverage-aware / rolling-horizon across rising arrival rates. *Headline:* smart policies win hardest under surge.
4. **Space-time tradeoff:** Floyd-Warshall precompute (O(V³)) vs. per-query Dijkstra (O(E log V)) — crossover by dispatch-query volume.
5. **Objective sensitivity:** optimal dispatch under the nonlinear *survival* objective vs. a naive *distance* objective — proving the objective choice changes who lives.

> A rigorously-shown negative result (e.g. "the rolling-horizon policy never beats myopic on our calm-day data") is still A-grade DAA work. Report honestly.

---

## 8. Build roadmap

| Phase | Deliverable | Notes |
|---|---|---|
| **1 — Core engine** | Road graph + Dijkstra + Floyd-Warshall + call/unit models + simulation clock | Hand-implement the graph algorithms; unit-test against `scipy` oracle |
| **2 — Dispatch solvers** | brute / B&B / Hungarian / greedy / coverage-aware / rolling-horizon | Common interface so policies are swappable for the comparison |
| **3 — Analysis harness** | Instrumentation (runtime, ops, lives-saved, late-rate) + the 5 experiments | This is the graded core — build it before the pretty UI |
| **4 — Frontend shell** | Design system + layout + map + Zustand state | Wire the tokens; get the command-center look right |
| **5 — Live wiring** | WebSocket streaming + animations + dual-engine shadow sim | The comparison bar + diverging counters |
| **6 — The demo** | Surge mode, polish, orchestrated load | Rehearse the highway-pileup moment until it's flawless |

**Sequencing rule:** the analysis harness (Phase 3) is the grade; the UI (Phases 4–6) is the win. Do the engine and analysis first so the demo sits on real, measured substance — then make it beautiful.

---

## 9. References (for the report)

- **Survival objective model:** Valenzuela TD, et al. *Estimating effectiveness of cardiac arrest interventions: a logistic regression survival model* / "graphic model" — survival = 67% − 2.3%/min (CPR) − 1.1%/min (defibrillation) − 2.1%/min (ACLS). PubMed: pubmed.ncbi.nlm.nih.gov/8214853/
- **7–10%/min decline rule:** American Red Cross CPR facts; Sudden Cardiac Arrest Foundation; Avive AED — survival from sudden cardiac arrest falls ~7–10% per minute without defibrillation.
- **Triage standard:** Medical Priority Dispatch System (MPDS) — six determinant levels Echo/Delta/Charlie/Bravo/Alpha/Omega; en.wikipedia.org/wiki/Medical_Priority_Dispatch_System
- **OR formulation:** Maxwell et al., *Approximate Dynamic Programming for Ambulance Redeployment* (INFORMS Journal on Computing); real-time dispatch & relocation ADP policies report ~12% lower expected response time and ~30.6% fewer high-priority late calls vs. static benchmarks (Manufacturing & Service Operations Management, 2017).
- **Algorithmics:** Kuhn–Munkres (Hungarian) assignment, O(n³); branch-and-bound for the assignment problem; Dijkstra; Floyd–Warshall; 0/1 knapsack with memory functions — all per the RVCE CD343AI syllabus and Levitin, *Introduction to the Design and Analysis of Algorithms*.
- **Road data:** OpenStreetMap via OSMnx (Boeing, G. 2017).

> Note: synthetic call/fleet data is calibrated to published clinical and dispatch patterns, not live operational feeds. The grade rests on algorithmic rigor and the empirical analysis, not on data realism.
