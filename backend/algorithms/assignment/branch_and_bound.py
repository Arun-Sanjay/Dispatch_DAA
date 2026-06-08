"""Branch-and-bound assignment — the syllabus exact method (DAA Unit V).

Assigns rows in order; at each node the lower bound is the committed cost plus, for
every unassigned row, its cheapest still-available column. A node is pruned when its
bound meets the incumbent. Columns are branched best-cost-first so a tight incumbent
appears early. The emitted node/prune/incumbent trace drives the live pruning tree;
``stats['nodes']`` (nodes explored) anchors the "B&B explodes" complexity plot.
"""
from __future__ import annotations

import math
from typing import Optional

from algorithms.trace import Tracer

INF = math.inf


def branch_and_bound_assignment(cost, tracer: Optional[Tracer] = None,
                                stats: Optional[dict] = None):
    n = len(cost)
    if n == 0:
        return [], 0.0
    best = {"val": INF, "assign": None}
    nodes = {"n": 0}

    def lower_bound(level, used, cur):
        b = cur
        for i in range(level, n):
            mn = INF
            row = cost[i]
            for j in range(n):
                if not used[j] and row[j] < mn:
                    mn = row[j]
            b += mn if mn != INF else 0.0
        return b

    def rec(level, used, cur, assign, parent):
        my = nodes["n"]
        nodes["n"] += 1
        bound = lower_bound(level, used, cur)
        if tracer:
            tracer.emit("node", id=my, parent=parent, level=level,
                        assign=list(assign), bound=round(bound, 3), cur=round(cur, 3))
        if bound >= best["val"]:
            if tracer:
                tracer.emit("prune", id=my, bound=round(bound, 3),
                            incumbent=round(best["val"], 3))
            return
        if level == n:
            if cur < best["val"]:
                best["val"] = cur
                best["assign"] = list(assign)
                if tracer:
                    tracer.emit("incumbent", id=my, total=round(cur, 3), assign=list(assign))
            return
        order = sorted((j for j in range(n) if not used[j]), key=lambda j: cost[level][j])
        for j in order:
            used[j] = True
            assign.append(j)
            rec(level + 1, used, cur + cost[level][j], assign, my)
            assign.pop()
            used[j] = False

    rec(0, [False] * n, 0.0, [], -1)
    if stats is not None:
        stats["nodes"] = nodes["n"]
    return best["assign"], best["val"]
