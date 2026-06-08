"""The five DispatchPulse analysis experiments → docs/figures/*.{png,svg} (+ CSV).

  1. Static solver race          — runtime vs n (brute/B&B/Hungarian/greedy)
  2. Intractability              — snapshot polynomial vs sequential MDP blow-up
  3. Policy sweep under load     — lives & late-rate vs arrival rate, 4 policies
  4. Space–time tradeoff         — Floyd–Warshall precompute vs per-query Dijkstra
  5. Objective sensitivity       — survival objective vs distance objective

Run:  PYTHONPATH=backend backend/.venv/bin/python -m analysis.run_all
"""
from __future__ import annotations

import csv
import os
import random
import time
from math import comb, factorial

import matplotlib.pyplot as plt

from analysis import common
from analysis.common import FIGDIR, INK, MUTED, POLICY_COLOR, SOLVER_COLOR

from algorithms.assignment.branch_and_bound import branch_and_bound_assignment
from algorithms.assignment.brute_force import brute_force_assignment
from algorithms.assignment.greedy import greedy_assignment
from algorithms.assignment.hungarian import hungarian_assignment
from algorithms.graph.dfs_bfs import bfs_layers
from algorithms.graph.dijkstra import dijkstra
from algorithms.graph.floyd_warshall import floyd_warshall
from policies import make_policy
from policies.base import compatibility, idle_units, maximize_assignment, pending_calls
from sim.generator import build_schedule


def _ms(fn, arg) -> float:
    s = time.perf_counter()
    fn(arg)
    return (time.perf_counter() - s) * 1000.0


# ---------------------------------------------------------------- 1
def exp1():
    print("[exp1] static solver race")
    ns = list(range(2, 11))
    trials = 3
    res: dict = {k: [] for k in ("brute", "bnb", "hungarian", "greedy")}
    for n in ns:
        mats = [[[random.Random(s * 97 + n + i).randint(1, 40) for _ in range(n)]
                 for i in range(n)] for s in range(trials)]
        best = lambda fn: min(_ms(fn, m) for m in mats)  # noqa: E731
        res["hungarian"].append(best(lambda m: hungarian_assignment(m)))
        res["greedy"].append(best(lambda m: greedy_assignment(m)))
        res["bnb"].append(best(lambda m: branch_and_bound_assignment(m)))
        res["brute"].append(best(lambda m: brute_force_assignment(m)) if n <= 9 else None)
    labels = {"brute": "Brute force  O(n!)", "bnb": "Branch & bound",
              "hungarian": "Hungarian  O(n³)", "greedy": "Greedy  O(n²·log n)"}
    fig, ax = plt.subplots(figsize=(7, 4.6))
    for k in ("brute", "bnb", "hungarian", "greedy"):
        xs = [n for n, v in zip(ns, res[k]) if v is not None]
        ys = [max(1e-4, v) for v in res[k] if v is not None]
        ax.plot(xs, ys, "o-", color=SOLVER_COLOR[k], lw=2, ms=4, label=labels[k])
    ax.set_yscale("log")
    ax.set_xlabel("n  (units = calls)")
    ax.set_ylabel("runtime (ms, log scale)")
    ax.set_title("STATIC SOLVER RACE — structure beats size")
    ax.grid(True, alpha=0.4)
    ax.legend(fontsize=8)
    common.save(fig, "exp1_solver_race")


# ---------------------------------------------------------------- 2
def exp2():
    print("[exp2] intractability")
    ns = list(range(2, 12))
    poly = [n ** 3 for n in ns]
    bnb = []
    for n in ns:
        st: dict = {}
        m = [[random.Random(n * 13 + i).randint(1, 40) for _ in range(n)] for i in range(n)]
        branch_and_bound_assignment(m, stats=st)
        bnb.append(st["nodes"])
    matchings = lambda n: sum(comb(n, k) ** 2 * factorial(k) for k in range(n + 1))  # noqa: E731
    seq = [matchings(n) ** 3 for n in ns]  # 3-epoch sequential state-space proxy
    fig, ax = plt.subplots(figsize=(7, 4.6))
    ax.plot(ns, poly, "o-", color="#2DD4BF", lw=2, ms=4, label="Snapshot assignment  Θ(n³) — polynomial")
    ax.plot(ns, bnb, "o-", color="#FF7A1A", lw=2, ms=4, label="Branch & bound nodes — exponential")
    ax.plot(ns, seq, "o-", color="#FF2D3B", lw=2, ms=4, label="Sequential MDP states (3-epoch) — intractable")
    ax.set_yscale("log")
    ax.set_xlabel("n")
    ax.set_ylabel("operations / states (log scale)")
    ax.set_title("THE TIME DIMENSION IS WHAT KILLS YOU")
    ax.grid(True, alpha=0.4)
    ax.legend(fontsize=8)
    common.save(fig, "exp2_intractability")


# ---------------------------------------------------------------- 3
def exp3(graph):
    print("[exp3] policy sweep under load (32 sims)…")
    rates = [0.6, 1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.4]
    pols = ["fcfs", "myopic", "coverage", "rolling"]
    lives: dict = {p: [] for p in pols}
    late: dict = {p: [] for p in pols}
    rows = []
    for r in rates:
        sched = build_schedule(graph, 1900, rate_per_min=r, seed=11)
        for p in pols:
            m = common.run_world(graph, list(sched), make_policy(p), duration=1800, surges=[500, 1100])
            lives[p].append(m["lives_saved"])
            late[p].append(m["late_rate"])
            rows.append((r, p, m["lives_saved"], m["late_rate"], m["timed_out"], m["avg_response_s"]))
    with open(os.path.join(FIGDIR, "exp3_policy_sweep.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["rate_per_min", "policy", "lives_saved", "late_rate", "timed_out", "avg_response_s"])
        w.writerows(rows)
    label = {"fcfs": "FCFS / nearest (naive)", "myopic": "Myopic-optimal",
             "coverage": "Coverage reserve", "rolling": "Rolling-horizon"}
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(11.5, 4.5))
    for p in pols:
        a1.plot(rates, lives[p], "o-", color=POLICY_COLOR[p], lw=2, ms=4, label=label[p])
        a2.plot(rates, late[p], "o-", color=POLICY_COLOR[p], lw=2, ms=4, label=label[p])
    a1.set_title("LIVES SAVED vs LOAD")
    a1.set_xlabel("arrival rate (calls/min)")
    a1.set_ylabel("expected lives saved")
    a2.set_title("HIGH-PRIORITY LATE-RATE vs LOAD")
    a2.set_xlabel("arrival rate (calls/min)")
    a2.set_ylabel("late-rate")
    for a in (a1, a2):
        a.grid(True, alpha=0.4)
        a.legend(fontsize=8)
    fig.suptitle("SMART POLICIES WIN HARDEST UNDER SURGE", color=INK, fontweight="bold")
    common.save(fig, "exp3_policy_sweep")


# ---------------------------------------------------------------- 4
def exp4(graph):
    print("[exp4] space–time tradeoff")
    src = graph.nearest_node(graph.center[1], graph.center[0])
    depth = bfs_layers(graph.adj, src, max_depth=6)
    nodes = list(depth.keys())[:160]
    keep = set(nodes)
    idx = {n: i for i, n in enumerate(nodes)}
    adj = {i: [] for i in range(len(nodes))}
    for n in nodes:
        for v, w in graph.adj[n]:
            if v in keep:
                adj[idx[n]].append((idx[v], w))
    V = len(nodes)
    t = time.perf_counter()
    floyd_warshall(list(range(V)), adj)
    fw_ms = (time.perf_counter() - t) * 1000.0
    t = time.perf_counter()
    for _ in range(5):
        dijkstra(adj, 0)
    dj_ms = (time.perf_counter() - t) * 1000.0 / 5
    Qs = list(range(0, 401, 20))
    cross = fw_ms / dj_ms if dj_ms else 0
    fig, ax = plt.subplots(figsize=(7, 4.6))
    ax.plot(Qs, [fw_ms] * len(Qs), "-", color="#2DD4BF", lw=2,
            label=f"Floyd–Warshall precompute (V={V}): {fw_ms:.0f} ms, then O(1)/query")
    ax.plot(Qs, [q * dj_ms for q in Qs], "-", color="#FF7A1A", lw=2,
            label=f"On-demand Dijkstra: {dj_ms:.2f} ms/query")
    ax.axvline(cross, color=MUTED, ls="--", lw=1)
    ax.annotate(f"crossover ≈ {cross:.0f} queries", (cross, fw_ms),
                color=INK, fontsize=8, xytext=(cross + 12, fw_ms * 1.25))
    ax.set_xlabel("number of dispatch queries Q")
    ax.set_ylabel("total time (ms)")
    ax.set_title("SPACE–TIME TRADEOFF — precompute vs per-query")
    ax.grid(True, alpha=0.4)
    ax.legend(fontsize=8)
    common.save(fig, "exp4_spacetime")


# ---------------------------------------------------------------- 5
class DistancePolicy:
    name = "distance"
    label = "Distance-optimal"

    def decide(self, world):
        units = idle_units(world)
        calls = pending_calls(world)
        if not units or not calls:
            return []
        V = [[0.0] * len(calls) for _ in units]
        for i, u in enumerate(units):
            for j, c in enumerate(calls):
                if compatibility(u.type, c.kind, c.level) > 0:
                    tt = world.graph.travel_time(u.node, c.node)
                    V[i][j] = 100000.0 / (1.0 + tt)
        return [(units[i].id, calls[j].id) for (i, j) in maximize_assignment(V)]


def exp5(graph):
    print("[exp5] objective sensitivity")
    rates = [1.0, 1.6, 2.2, 2.8, 3.4]
    surv, dist = [], []
    for r in rates:
        sched = build_schedule(graph, 1900, rate_per_min=r, seed=21)
        surv.append(common.run_world(graph, list(sched), make_policy("myopic"), 1800, surges=[500, 1100])["lives_saved"])
        dist.append(common.run_world(graph, list(sched), DistancePolicy(), 1800, surges=[500, 1100])["lives_saved"])
    fig, ax = plt.subplots(figsize=(7, 4.6))
    x = list(range(len(rates)))
    w = 0.36
    ax.bar([i - w / 2 for i in x], surv, w, color="#2DD4BF", label="Survival objective")
    ax.bar([i + w / 2 for i in x], dist, w, color="#FF7A1A", label="Distance objective")
    ax.set_xticks(x)
    ax.set_xticklabels([f"{r:g}" for r in rates])
    ax.set_xlabel("arrival rate (calls/min)")
    ax.set_ylabel("expected lives saved")
    ax.set_title("THE OBJECTIVE DECIDES WHO LIVES")
    ax.grid(True, alpha=0.3, axis="y")
    ax.legend(fontsize=8)
    common.save(fig, "exp5_objective")


def main():
    common.style()
    t0 = time.time()
    exp1()
    exp2()
    g = common.load_graph(0.55)
    exp3(g)
    exp5(g)
    exp4(common.load_graph(1.0))
    print(f"all experiments done in {time.time() - t0:.1f}s → docs/figures/")


if __name__ == "__main__":
    main()
