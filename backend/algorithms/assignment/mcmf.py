"""Min-cost max-flow assignment — a second, exact route to the optimum (DAA Unit IV/V).

Models the assignment problem as a flow network (source → rows → cols → sink, all unit
capacities) and finds a min-cost flow of value n by successive shortest augmenting
paths (SPFA / Bellman-Ford queue). Demonstrates LP / flow duality: it must agree with
the Hungarian solver on the optimal value — two roads to the same optimum.
"""
from __future__ import annotations

import math
from collections import deque
from typing import Optional

from algorithms.trace import Tracer

INF = math.inf


def mcmf_assignment(cost, tracer: Optional[Tracer] = None):
    n = len(cost)
    if n == 0:
        return [], 0.0
    N = 2 * n + 2
    S, T = 0, 2 * n + 1
    to: list[int] = []
    cap: list[int] = []
    cst: list[float] = []
    head: list[list[int]] = [[] for _ in range(N)]

    def add(u, v, c, w):
        head[u].append(len(to)); to.append(v); cap.append(c); cst.append(w)
        head[v].append(len(to)); to.append(u); cap.append(0); cst.append(-w)

    for i in range(n):
        add(S, 1 + i, 1, 0.0)
        add(1 + n + i, T, 1, 0.0)
        for j in range(n):
            add(1 + i, 1 + n + j, 1, float(cost[i][j]))

    total = 0.0
    while True:  # successive shortest augmenting paths
        dist = [INF] * N
        pe = [-1] * N
        inq = [False] * N
        dist[S] = 0.0
        dq = deque([S])
        inq[S] = True
        while dq:
            u = dq.popleft()
            inq[u] = False
            du = dist[u]
            for e in head[u]:
                if cap[e] > 0 and du + cst[e] < dist[to[e]] - 1e-12:
                    dist[to[e]] = du + cst[e]
                    pe[to[e]] = e
                    if not inq[to[e]]:
                        inq[to[e]] = True
                        dq.append(to[e])
        if dist[T] == INF:
            break
        e = pe[T]
        while e != -1:  # push one unit back along the path
            cap[e] -= 1
            cap[e ^ 1] += 1
            e = pe[to[e ^ 1]]
        total += dist[T]
        if tracer:
            tracer.emit("augment", cost_so_far=round(total, 3))

    assign = [-1] * n
    for i in range(n):
        for e in head[1 + i]:
            v = to[e]
            if 1 + n <= v <= 2 * n and cap[e] == 0:  # saturated forward edge ⇒ matched
                assign[i] = v - (1 + n)
    total = sum(cost[i][assign[i]] for i in range(n) if assign[i] >= 0)
    return assign, total
