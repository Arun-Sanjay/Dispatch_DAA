"""Floyd–Warshall all-pairs shortest paths — dynamic programming (DAA Unit IV).

Precomputes the station↔zone transit matrix for O(1) dispatch-time lookups. The
space–time tradeoff against per-query Dijkstra (precompute O(V^3) once vs.
O(E log V) per query) is one of the analysis experiments. O(V^3) time, O(V^2) space.
"""
from __future__ import annotations

import math
from typing import Optional

from algorithms.trace import Tracer

Adj = dict[int, list[tuple[int, float]]]
INF = math.inf


def floyd_warshall(nodes: list[int], adj: Adj, tracer: Optional[Tracer] = None):
    """Return (dist, nxt, index): dist[i][j] shortest distance, nxt for paths."""
    index = {n: i for i, n in enumerate(nodes)}
    V = len(nodes)
    dist = [[INF] * V for _ in range(V)]
    nxt: list[list[Optional[int]]] = [[None] * V for _ in range(V)]
    for i in range(V):
        dist[i][i] = 0.0
    for u in nodes:  # seed with direct edges
        i = index[u]
        for v, w in adj.get(u, ()):
            j = index[v]
            if w < dist[i][j]:
                dist[i][j] = w
                nxt[i][j] = v

    for k in range(V):  # DP: allow intermediate vertices drawn from {0..k}
        if tracer:
            tracer.emit("k_round", k=k, node=nodes[k])
        dk = dist[k]
        for i in range(V):
            dik = dist[i][k]
            if dik == INF:
                continue
            di = dist[i]
            for j in range(V):
                cand = dik + dk[j]
                if cand < di[j]:
                    di[j] = cand
                    nxt[i][j] = nxt[i][k]
                    if tracer:
                        tracer.emit("update", i=i, j=j, k=k, new_dist=cand)
    return dist, nxt, index


def fw_path(nxt, index, src: int, dst: int) -> list[int]:
    """Reconstruct the src→dst path from the ``nxt`` successor matrix."""
    if nxt[index[src]][index[dst]] is None:
        return []
    j = index[dst]
    path = [src]
    while src != dst:
        src = nxt[index[src]][j]
        path.append(src)
    return path
