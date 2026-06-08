"""On-demand algorithm traces for the Algorithm-Scope visualizer.

Each function runs a hand-implemented algorithm with tracing on and returns a compact,
JSON-serializable record the frontend animates (matrix reductions, a growing B&B tree,
the Dijkstra wavefront on the real map, a filling DP table, a live solver race).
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


# ---------------------------------------------------------------- assignment
def assignment_scope(n: int = 5, seed: int | None = None) -> dict:
    """Hungarian (matrix reduction) raced against branch-and-bound on one instance."""
    n = max(2, min(8, n))
    rnd = random.Random(seed if seed is not None else 1234 + n)
    cost = [[rnd.randint(5, 40) for _ in range(n)] for _ in range(n)]

    tm = Tracer(name="hungarian")
    a_m, t_m = hungarian_munkres(cost, tm)
    tb = Tracer(name="bnb")
    stats: dict = {}
    a_b, t_b = branch_and_bound_assignment(cost, tb, stats)

    return {
        "n": n,
        "cost": cost,
        "optimal": t_m,
        "hungarian": {"assign": a_m, "total": t_m, "trace": tm.to_list()},
        "bnb": {"assign": a_b, "total": t_b, "nodes": stats.get("nodes", 0),
                "trace": tb.to_list()},
    }


# ---------------------------------------------------------------- dijkstra wavefront
def dijkstra_scope(graph, spread: float = 0.010) -> dict:
    """Traced Dijkstra on the real Bangalore graph → an expanding settled-node wavefront."""
    clat, clon = graph.center
    src = graph.nearest_node(clon - spread * 0.6, clat - spread * 0.45)
    dst = graph.nearest_node(clon + spread, clat + spread * 0.7)

    tr = Tracer(name="dijkstra", max_events=60_000)
    dist, prev = dijkstra(graph.adj, src, dst, tr)

    settled = [e for e in tr.events if e["kind"] == "settle"]
    if len(settled) > 1400:                       # keep the payload light
        stride = math.ceil(len(settled) / 1400)
        settled = settled[::stride]
    wave = [{"order": e["order"], "lon": graph.coords[e["node"]][0],
             "lat": graph.coords[e["node"]][1], "dist": round(e["dist"], 1)}
            for e in settled]
    path = reconstruct_path(prev, src, dst)
    return {
        "src": {"lon": graph.coords[src][0], "lat": graph.coords[src][1]},
        "dst": {"lon": graph.coords[dst][0], "lat": graph.coords[dst][1]},
        "settled": wave,
        "settled_count": sum(1 for e in tr.events if e["kind"] == "settle"),
        "path": [graph.coords[node] for node in path],
        "path_seconds": round(dist.get(dst, 0.0), 1),
    }


# ---------------------------------------------------------------- knapsack DP
def knapsack_scope(seed: int | None = None) -> dict:
    """Surge-triage as 0/1 knapsack — a filling DP table."""
    rnd = random.Random(seed if seed is not None else 7)
    labels = ["ECHO", "DELTA", "DELTA", "CHARLIE", "BRAVO", "ALPHA"]
    weights = [rnd.choice([1, 1, 2]) for _ in labels]
    values = [round(v, 1) for v in (90, 55, 52, 28, 12, 4)]
    capacity = 4  # available ALS units
    tr = Tracer(name="knapsack", max_events=4000)
    best, chosen = knapsack_01(weights, values, capacity, tr)
    return {"labels": labels, "weights": weights, "values": values,
            "capacity": capacity, "best": best, "chosen": chosen,
            "trace": tr.to_list()}


# ---------------------------------------------------------------- Floyd–Warshall
def floyd_scope(n: int = 7, seed: int | None = None) -> dict:
    """Traced Floyd–Warshall on a small ring-laid graph — an updating all-pairs matrix."""
    n = max(4, min(9, n))
    rnd = random.Random(seed if seed is not None else 99)
    coords = [[round(math.cos(2 * math.pi * i / n), 3), round(math.sin(2 * math.pi * i / n), 3)]
              for i in range(n)]
    adj: dict[int, list] = {i: [] for i in range(n)}
    for i in range(n):
        for j in range(n):
            if i != j and rnd.random() < 0.5:
                w = float(rnd.randint(1, 9))
                adj[i].append((j, w))
    tr = Tracer(name="floyd", max_events=8000)
    dist, _nxt, _idx = floyd_warshall(list(range(n)), adj, tr)
    fin = [[None if math.isinf(dist[i][j]) else round(dist[i][j], 1)
            for j in range(n)] for i in range(n)]
    return {"n": n, "coords": coords, "edges": [[i, v, w] for i in adj for v, w in adj[i]],
            "final": fin, "trace": tr.to_list()}


# ---------------------------------------------------------------- complexity race
def complexity_scope(nmax: int = 9, trials: int = 3) -> dict:
    """Wall-clock (ms) vs n for brute / B&B / Hungarian / greedy — the live race."""
    nmax = max(3, min(11, nmax))
    ns = list(range(2, nmax + 1))
    out = {"n": ns, "brute": [], "bnb": [], "hungarian": [], "greedy": [], "bnb_nodes": []}
    for n in ns:
        mats = [[[random.Random(s * 50 + n).randint(1, 40) for _ in range(n)]
                 for _ in range(n)] for s in range(trials)]

        def best_ms(fn, run_brute=True):
            t = math.inf
            for m in mats:
                s = time.perf_counter()
                fn(m)
                t = min(t, (time.perf_counter() - s) * 1000.0)
            return round(t, 4)

        out["hungarian"].append(best_ms(lambda m: hungarian_assignment(m)))
        out["greedy"].append(best_ms(lambda m: greedy_assignment(m)))
        stats: dict = {}
        out["bnb"].append(best_ms(lambda m: branch_and_bound_assignment(m, stats=stats)))
        out["bnb_nodes"].append(stats.get("nodes", 0))
        out["brute"].append(best_ms(lambda m: brute_force_assignment(m)) if n <= 8 else None)
    return out
