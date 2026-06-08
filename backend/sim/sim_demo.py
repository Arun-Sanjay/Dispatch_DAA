"""Headless dual-engine sanity run — verify the optimal vs naive divergence.

Run:  PYTHONPATH=backend backend/.venv/bin/python -m sim.sim_demo
"""
from __future__ import annotations

import sys
import time

from policies import make_policy
from sim.citygraph import RoadGraph
from sim.generator import build_schedule, highway_pileup
from sim.world import World


def run(graph, schedule, policy_name, surges):
    w = World(graph, make_policy(policy_name), schedule, seed=3, name=policy_name)
    t = 0.0
    fired = set()
    while t < 1800:
        w.advance(3.0)
        t += 3.0
        for st in surges:
            if st not in fired and abs(t - st) < 1.6:
                w.inject(highway_pileup(graph, w.t + 1.0, seed=int(st)))
                fired.add(st)
    return w.metrics.as_dict()


def main():
    t0 = time.time()
    g = RoadGraph.load(travel_scale=0.55)
    print(f"graph: {g.n} nodes ({g.meta.get('source')}), loaded in {time.time()-t0:.2f}s")
    schedule = build_schedule(g, 3600, rate_per_min=2.0, seed=3)
    surges = [500, 1000]

    names = sys.argv[1:] or ["fcfs", "myopic", "coverage", "rolling"]
    rows = {name: run(g, schedule, name, surges) for name in names}

    cols = ("lives_saved", "lives_lost", "served", "timed_out", "late_rate", "avg_response_s")
    print(f"\n{'policy':<10}" + "".join(f"{c:>14}" for c in cols))
    for name in names:
        m = rows[name]
        print(f"{name:<10}" + "".join(f"{m[c]:>14}" for c in cols))
    print(f"\nran {len(names)} policies in {time.time()-t0:.2f}s wall")


if __name__ == "__main__":
    main()
