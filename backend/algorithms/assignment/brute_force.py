"""Brute-force assignment by permutation — O(n!) (DAA Unit I).

The ground-truth optimum for small n (≤ ~8): evaluates every column permutation. Used
to validate the faster solvers and to anchor the empirical complexity study where it
visibly explodes.
"""
from __future__ import annotations

from itertools import permutations
from typing import Optional

from algorithms.trace import Tracer


def brute_force_assignment(cost, tracer: Optional[Tracer] = None, stats: Optional[dict] = None):
    n = len(cost)
    if n == 0:
        return [], 0.0
    best = None
    best_perm = None
    count = 0
    for perm in permutations(range(n)):
        count += 1
        total = sum(cost[i][perm[i]] for i in range(n))
        if tracer:
            tracer.emit("try", perm=list(perm), total=round(total, 3))
        if best is None or total < best - 1e-12:
            best = total
            best_perm = perm
            if tracer:
                tracer.emit("incumbent", perm=list(perm), total=round(total, 3))
    if stats is not None:
        stats["permutations"] = count
    return list(best_perm), best
