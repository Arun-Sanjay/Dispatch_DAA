"""0/1 knapsack — dynamic programming + memory functions (DAA Unit IV); subset-sum
backtracking (DAA Unit V).

**Surge triage:** with fewer ALS units than Echo/Delta calls, choose the subset of
calls to commit scarce capacity to, maximising expected lives saved under the unit
budget. :func:`knapsack_01` is bottom-up and emits the DP table for the visualizer;
:func:`knapsack_memo` is the top-down memory-function form; :func:`subset_sum` is exact
backtracking feasibility of a chosen subset.
"""
from __future__ import annotations

from typing import Optional

from algorithms.trace import Tracer


def knapsack_01(weights, values, capacity, tracer: Optional[Tracer] = None):
    """Bottom-up 0/1 knapsack. Returns (best_value, chosen_indices)."""
    n = len(weights)
    W = int(capacity)
    dp = [[0.0] * (W + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        wi = int(weights[i - 1])
        vi = float(values[i - 1])
        for w in range(W + 1):
            dp[i][w] = dp[i - 1][w]
            took = False
            if wi <= w:
                cand = dp[i - 1][w - wi] + vi
                if cand > dp[i][w]:
                    dp[i][w] = cand
                    took = True
            if tracer:
                tracer.emit("cell", i=i, w=w, value=round(dp[i][w], 3), took=took)
    chosen = []
    w = W
    for i in range(n, 0, -1):
        if dp[i][w] != dp[i - 1][w]:
            chosen.append(i - 1)
            w -= int(weights[i - 1])
    chosen.reverse()
    return dp[n][W], chosen


def knapsack_memo(weights, values, capacity):
    """Top-down memoised knapsack (a 'memory function'). Returns best value."""
    n = len(weights)
    W = int(capacity)
    memo: dict[tuple[int, int], float] = {}

    def best(i, w):
        if i == n or w == 0:
            return 0.0
        if (i, w) in memo:
            return memo[(i, w)]
        res = best(i + 1, w)
        wi = int(weights[i])
        if wi <= w:
            res = max(res, values[i] + best(i + 1, w - wi))
        memo[(i, w)] = res
        return res

    return best(0, W)


def subset_sum(items, target, tracer: Optional[Tracer] = None):
    """Exact subset-sum feasibility by backtracking. Returns indices or None."""
    n = len(items)
    chosen: list[int] = []

    def rec(i, remaining):
        if remaining == 0:
            return True
        if i == n or remaining < 0:
            return False
        if tracer:
            tracer.emit("visit", i=i, remaining=remaining)
        chosen.append(i)
        if items[i] <= remaining and rec(i + 1, remaining - items[i]):
            return True
        chosen.pop()
        return rec(i + 1, remaining)

    return list(chosen) if rec(0, target) else None
