"""Greedy assignment — O(n² log n) heuristic (DAA Unit IV).

Sorts all (row, col) pairs by cost ascending and commits each pair if both endpoints
are still free. Fast but not optimal — the heuristic baseline the exact solvers are
measured against (and the seed of the "nearest-available" naive dispatcher).
"""
from __future__ import annotations

from typing import Optional

from algorithms.trace import Tracer


def greedy_assignment(cost, tracer: Optional[Tracer] = None):
    n = len(cost)
    if n == 0:
        return [], 0.0
    pairs = sorted((cost[i][j], i, j) for i in range(n) for j in range(n))
    assign = [-1] * n
    used_col = [False] * n
    total = 0.0
    filled = 0
    for c, i, j in pairs:
        if assign[i] == -1 and not used_col[j]:
            assign[i] = j
            used_col[j] = True
            total += c
            filled += 1
            if tracer:
                tracer.emit("pick", row=i, col=j, cost=round(c, 3))
            if filled == n:
                break
    return assign, total
