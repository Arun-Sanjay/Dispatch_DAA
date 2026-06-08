"""Topological sort — Kahn's algorithm, BFS on in-degrees (DAA Unit II).

Orders multi-stage incident precedence (e.g. *fire controlled → medical may enter*).
Returns ``None`` on a cycle — i.e. an infeasible precedence specification.
"""
from __future__ import annotations

from collections import deque
from typing import Optional

from algorithms.trace import Tracer


def topological_sort(nodes, edges, tracer: Optional[Tracer] = None):
    """``edges``: list[(u, v)] meaning u must precede v. Returns order, or None if cyclic."""
    indeg = {n: 0 for n in nodes}
    succ: dict = {n: [] for n in nodes}
    for u, v in edges:
        succ[u].append(v)
        indeg[v] += 1
    q = deque([n for n in nodes if indeg[n] == 0])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        if tracer:
            tracer.emit("emit", node=u)
        for v in succ[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == len(nodes) else None
