"""On-demand algorithm traces for the Algorithm-Scope visualizer — driven by LIVE state.

Each function reads the running simulation (the selected engine's world) and runs a
hand-implemented algorithm on the *actual* current instance — the real idle units ×
pending calls, the real dispatch route, the real surge-triage — so the visualizer
reflects exactly what the engine is deciding. Graceful synthetic fallbacks cover the
cold-start / calm case when there is nothing live to show. The complexity tab stays a
synthetic benchmark (it measures algorithm *scaling*, which needs varied input sizes).
"""
from __future__ import annotations

import math
import random
import time

from algorithms.assignment.branch_and_bound import branch_and_bound_assignment
from algorithms.assignment.brute_force import brute_force_assignment
from algorithms.assignment.greedy import greedy_assignment
from algorithms.assignment.hungarian import hungarian_assignment, hungarian_munkres
from algorithms.graph.dijkstra import dijkstra, reconstruct_path
from algorithms.graph.floyd_warshall import floyd_warshall
from algorithms.knapsack import knapsack_01
from algorithms.trace import Tracer
from sim.domain import (CallStatus, LEVEL_NAME, MPDS, P_STAKE, SEVERITY_WEIGHT,
                        UNIT_NAME, UnitStatus, UnitType)
from sim.survival import compatibility, dispatch_value, survival_fraction

INF = float("inf")


# ---------------------------------------------------------------- live instance
def _live_units_calls(eng, cap=6):
    """The live idle-units × pending-calls instance (or the last decision), capped.

    Returns (graph, units, calls, live) or None if nothing meaningful exists yet.
    units: [(id, type, node)] · calls: [(id, level, kind, node)]
    """
    w = eng._current
    g = eng.graph
    units = [(u.id, u.type, u.node) for u in w.units.values() if u.status == UnitStatus.IDLE]
    calls = [(c.id, c.level, c.kind, c.node) for c in w.calls.values() if c.status == CallStatus.PENDING]
    live = True
    if len(units) < 2 or len(calls) < 1:
        if w.last_decision:
            units = list(w.last_decision["units"])
            calls = list(w.last_decision["calls"])
            live = False
    if len(units) < 2 or len(calls) < 1:
        return None
    # keep the most urgent calls and the most relevant units (legible + meaningful)
    calls = sorted(calls, key=lambda c: c[1])[:cap]
    def best_val(u):
        return max((dispatch_value(u[1], c[2], c[1], g.travel_time(u[2], c[3]) / 60.0)
                    for c in calls), default=0.0)
    units = sorted(units, key=best_val, reverse=True)[:cap]
    return g, units, calls, live


# ---------------------------------------------------------------- assignment
def assignment_scope(eng):
    """Hungarian (matrix) raced against branch-and-bound on the REAL dispatch instance."""
    inst = _live_units_calls(eng, cap=5)
    if inst is None:
        return _synthetic_assignment()
    g, units, calls, live = inst
    n, m = len(units), len(calls)
    V = [[0.0] * m for _ in range(n)]
    for i, u in enumerate(units):
        for j, c in enumerate(calls):
            comp = compatibility(u[1], c[2], c[1])
            tt = g.travel_time(u[2], c[3])
            V[i][j] = round(dispatch_value(u[1], c[2], c[1], tt / 60.0), 1) if (comp > 0 and tt != INF) else 0.0
    size = max(n, m)
    top = max((V[i][j] for i in range(n) for j in range(m)), default=0.0) + 1.0
    # square integer COST matrix (minimising cost ⇒ maximising survival value)
    cost = [[int(round(top - (V[i][j] if (i < n and j < m) else 0.0))) for j in range(size)]
            for i in range(size)]

    tm = Tracer(name="hungarian")
    a_m, t_m = hungarian_munkres(cost, tm)
    tb = Tracer(name="bnb")
    stats: dict = {}
    a_b, t_b = branch_and_bound_assignment(cost, tb, stats)

    rows = [u[0] for u in units] + ["—"] * (size - n)
    cols = [{"id": c[0], "level": LEVEL_NAME[c[1]]} for c in calls] + [{"id": "—", "level": ""}] * (size - m)
    return {
        "n": size, "cost": cost, "optimal": t_m, "live": live,
        "rows": rows, "cols": cols,
        "value_top": int(round(top)),
        "hungarian": {"assign": a_m, "total": t_m, "trace": tm.to_list()},
        "bnb": {"assign": a_b, "total": t_b, "nodes": stats.get("nodes", 0), "trace": tb.to_list()},
    }


def _synthetic_assignment(n=5):
    rnd = random.Random(7)
    cost = [[rnd.randint(5, 40) for _ in range(n)] for _ in range(n)]
    tm = Tracer()
    a_m, t_m = hungarian_munkres(cost, tm)
    tb = Tracer()
    stats: dict = {}
    a_b, t_b = branch_and_bound_assignment(cost, tb, stats)
    return {
        "n": n, "cost": cost, "optimal": t_m, "live": False,
        "rows": [f"U{i + 1}" for i in range(n)], "cols": [{"id": f"C{j + 1}", "level": ""} for j in range(n)],
        "value_top": 45,
        "hungarian": {"assign": a_m, "total": t_m, "trace": tm.to_list()},
        "bnb": {"assign": a_b, "total": t_b, "nodes": stats.get("nodes", 0), "trace": tb.to_list()},
    }


# ---------------------------------------------------------------- dijkstra wavefront
def dijkstra_scope(eng):
    """Traced Dijkstra on the REAL road graph for the most recent dispatch's route."""
    g = eng.graph
    lr = eng._current.last_route
    if lr:
        src, dst = lr["src"], lr["dst"]
        meta = {"unit": lr["unit"], "call": lr["call"], "level": lr["level"], "live": True}
    else:
        clat, clon = g.center
        src = g.nearest_node(clon - 0.006, clat - 0.004)
        dst = g.nearest_node(clon + 0.010, clat + 0.007)
        meta = {"live": False}

    tr = Tracer(name="dijkstra", max_events=60_000)
    dist, prev = dijkstra(g.adj, src, dst, tr)
    settled = [e for e in tr.events if e["kind"] == "settle"]
    if len(settled) > 1400:
        stride = math.ceil(len(settled) / 1400)
        settled = settled[::stride]
    wave = [{"order": e["order"], "lon": g.coords[e["node"]][0], "lat": g.coords[e["node"]][1],
             "dist": round(e["dist"], 1)} for e in settled]
    path = reconstruct_path(prev, src, dst)
    return {
        "src": {"lon": g.coords[src][0], "lat": g.coords[src][1]},
        "dst": {"lon": g.coords[dst][0], "lat": g.coords[dst][1]},
        "settled": wave,
        "settled_count": sum(1 for e in tr.events if e["kind"] == "settle"),
        "path": [g.coords[node] for node in path],
        "path_seconds": round(dist.get(dst, 0.0), 1),
        "meta": meta,
    }


# ---------------------------------------------------------------- knapsack DP
def knapsack_scope(eng):
    """Surge triage as 0/1 knapsack on the REAL pending criticals vs. idle ALS capacity."""
    w = eng._current
    crit = [c for c in w.calls.values()
            if c.status in (CallStatus.PENDING, CallStatus.ASSIGNED) and c.level <= MPDS.CHARLIE]
    crit = sorted(crit, key=lambda c: c.level)[:7]
    idle_als = sum(1 for u in w.units.values() if u.status == UnitStatus.IDLE and u.type == UnitType.ALS)
    capacity = max(2, idle_als if idle_als else 3)
    if len(crit) < 2:
        return _synthetic_knapsack()
    labels = [LEVEL_NAME[c.level] for c in crit]
    weights = [2 if c.level == MPDS.ECHO else 1 for c in crit]   # an Echo ties up more capacity
    values = [round(P_STAKE[c.level] * 100 * survival_fraction(c.level, max(0.0, w.t - c.t_arrival) / 60.0))
              for c in crit]
    values = [max(1, v) for v in values]
    tr = Tracer(name="knapsack", max_events=4000)
    best, chosen = knapsack_01(weights, values, capacity, tr)
    return {"labels": labels, "weights": weights, "values": values, "capacity": capacity,
            "best": best, "chosen": chosen, "trace": tr.to_list(), "live": True,
            "ids": [c.id for c in crit]}


def _synthetic_knapsack():
    labels = ["ECHO", "DELTA", "DELTA", "CHARLIE", "BRAVO", "ALPHA"]
    weights = [2, 1, 1, 1, 1, 1]
    values = [90, 55, 52, 28, 12, 4]
    tr = Tracer(max_events=4000)
    best, chosen = knapsack_01(weights, values, 4, tr)
    return {"labels": labels, "weights": weights, "values": values, "capacity": 4,
            "best": best, "chosen": chosen, "trace": tr.to_list(), "live": False,
            "ids": [f"C{i}" for i in range(len(labels))]}


# ---------------------------------------------------------------- Floyd–Warshall
def floyd_scope(eng, n=7):
    """Traced Floyd–Warshall on the REAL station↔station network — the dispatch precompute matrix.

    Vertices are the six hospital stations (spread across the city). We keep only each station's two
    nearest neighbours by real road travel-time, so the graph is sparse — and Floyd's job is to *discover*
    the shortest multi-hop route for every other pair (e.g. Victoria→HOSMAT via Mallya). Edge weights are
    real minutes, so the matrix shows meaningful all-pairs travel times.
    """
    g = eng.graph
    try:
        from sim.fleet import STATION_SPECS
        specs = list(STATION_SPECS)
        raw_nodes = [g.nearest_node(s[2], s[1]) for s in specs]   # spec = (name, lat, lon, fleet)
    except Exception:
        specs, raw_nodes = [], []
    seen: set = set()
    nodes, labels = [], []
    for nd, s in zip(raw_nodes, specs):
        if nd not in seen:
            seen.add(nd)
            nodes.append(nd)
            labels.append(s[0])
    if len(nodes) < 4:
        return _synthetic_floyd(n)
    N = len(nodes)
    tt = [[g.travel_time(nodes[i], nodes[j]) / 60.0 for j in range(N)] for i in range(N)]
    adj: dict[int, list] = {i: [] for i in range(N)}
    edge_set: set = set()
    for i in range(N):
        order = sorted((j for j in range(N) if j != i and not math.isinf(tt[i][j])), key=lambda j: tt[i][j])
        for j in order[:2]:                                       # two nearest neighbours → sparse graph
            for a, b in ((i, j), (j, i)):                         # roads run both ways between stations
                if (a, b) not in edge_set:
                    edge_set.add((a, b))
                    adj[a].append((b, round(tt[a][b], 1)))
    raw = [g.coords[nd] for nd in nodes]
    xs = [c[0] for c in raw]
    ys = [c[1] for c in raw]
    spanx = (max(xs) - min(xs)) or 1
    spany = (max(ys) - min(ys)) or 1
    coords = [[round(2 * (c[0] - min(xs)) / spanx - 1, 3), round(-(2 * (c[1] - min(ys)) / spany - 1), 3)] for c in raw]
    tr = Tracer(name="floyd", max_events=8000)
    dist, _nxt, _idx = floyd_warshall(list(range(N)), adj, tr)
    fin = [[None if math.isinf(dist[i][j]) else round(dist[i][j], 1) for j in range(N)] for i in range(N)]
    return {"n": N, "coords": coords, "edges": [[i, v, w] for i in adj for v, w in adj[i]],
            "final": fin, "trace": tr.to_list(), "live": True, "labels": labels}


def _synthetic_floyd(n=7):
    rnd = random.Random(99)
    coords = [[round(math.cos(2 * math.pi * i / n), 3), round(math.sin(2 * math.pi * i / n), 3)] for i in range(n)]
    adj: dict[int, list] = {i: [] for i in range(n)}
    for i in range(n):
        for j in range(n):
            if i != j and rnd.random() < 0.5:
                adj[i].append((j, float(rnd.randint(1, 9))))
    tr = Tracer(max_events=8000)
    dist, _n, _i = floyd_warshall(list(range(n)), adj, tr)
    fin = [[None if math.isinf(dist[i][j]) else round(dist[i][j], 1) for j in range(n)] for i in range(n)]
    return {"n": n, "coords": coords, "edges": [[i, v, w] for i in adj for v, w in adj[i]],
            "final": fin, "trace": tr.to_list(), "live": False}


# ---------------------------------------------------------------- complexity race (benchmark)
def complexity_scope(nmax=9, trials=3):
    """Wall-clock (ms) vs n for the hand-coded solvers — a scaling benchmark, not a live instance."""
    nmax = max(3, min(11, nmax))
    ns = list(range(2, nmax + 1))
    out = {"n": ns, "brute": [], "bnb": [], "hungarian": [], "greedy": [], "bnb_nodes": []}
    for n in ns:
        mats = [[[random.Random(s * 50 + n).randint(1, 40) for _ in range(n)]
                 for _ in range(n)] for s in range(trials)]

        def best_ms(fn):
            t = INF
            for mm in mats:
                s = time.perf_counter()
                fn(mm)
                t = min(t, (time.perf_counter() - s) * 1000.0)
            return round(t, 4)

        out["hungarian"].append(best_ms(lambda mm: hungarian_assignment(mm)))
        out["greedy"].append(best_ms(lambda mm: greedy_assignment(mm)))
        stats: dict = {}
        out["bnb"].append(best_ms(lambda mm: branch_and_bound_assignment(mm, stats=stats)))
        out["bnb_nodes"].append(stats.get("nodes", 0))
        out["brute"].append(best_ms(lambda mm: brute_force_assignment(mm)) if n <= 8 else None)
    return out
