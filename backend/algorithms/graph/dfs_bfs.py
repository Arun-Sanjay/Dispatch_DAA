"""DFS / BFS — graph traversal (DAA Unit II).

``bfs_layers`` drives the coverage flood-fill halo (expanding hop-rings);
``reachable_within`` gives the real travel-time-bounded 8-minute reachability set
used by the coverage-aware policy; ``dfs_preorder`` and ``connected_components``
analyse the response network.
"""
from __future__ import annotations

import math
from collections import deque
from typing import Optional

from algorithms.heap import BinaryHeap
from algorithms.trace import Tracer

Adj = dict[int, list[tuple[int, float]]]


def bfs_layers(adj: Adj, source: int, max_depth: Optional[int] = None,
               tracer: Optional[Tracer] = None) -> dict[int, int]:
    """Unweighted BFS; returns {node: hop-distance}. The textbook level-order sweep."""
    depth = {source: 0}
    q = deque([source])
    if tracer:
        tracer.emit("init", source=source)
    while q:
        u = q.popleft()
        if max_depth is not None and depth[u] >= max_depth:
            continue
        for v, _w in adj.get(u, ()):
            if v not in depth:
                depth[v] = depth[u] + 1
                if tracer:
                    tracer.emit("visit", node=v, depth=depth[v], frm=u)
                q.append(v)
    return depth


def reachable_within(adj: Adj, source: int, budget: float,
                     tracer: Optional[Tracer] = None) -> dict[int, float]:
    """Cost-bounded reachability (travel-time ≤ budget) — a bounded Dijkstra.

    The coverage primitive: which demand a unit can reach within the response window.
    """
    dist = {source: 0.0}
    pq = BinaryHeap()
    pq.push(0.0, source)
    seen: set[int] = set()
    while len(pq):
        d, u = pq.pop()
        if u in seen:
            continue
        seen.add(u)
        if tracer:
            tracer.emit("reach", node=u, dist=d)
        for v, w in adj.get(u, ()):
            nd = d + w
            if nd <= budget and nd < dist.get(v, math.inf):
                dist[v] = nd
                pq.push(nd, v)
    return dist


def dfs_preorder(adj: Adj, source: int, tracer: Optional[Tracer] = None) -> list[int]:
    order: list[int] = []
    seen: set[int] = set()
    stack = [source]
    while stack:
        u = stack.pop()
        if u in seen:
            continue
        seen.add(u)
        order.append(u)
        if tracer:
            tracer.emit("visit", node=u, order=len(order))
        for v, _w in reversed(adj.get(u, ())):
            if v not in seen:
                stack.append(v)
    return order


def connected_components(nodes: list[int], adj: Adj) -> list[list[int]]:
    """Weakly-connected components (edges treated as undirected)."""
    und: dict[int, set[int]] = {n: set() for n in nodes}
    for u in nodes:
        for v, _w in adj.get(u, ()):
            und[u].add(v)
            und.setdefault(v, set()).add(u)
    seen: set[int] = set()
    comps: list[list[int]] = []
    for s in nodes:
        if s in seen:
            continue
        comp: list[int] = []
        stack = [s]
        while stack:
            u = stack.pop()
            if u in seen:
                continue
            seen.add(u)
            comp.append(u)
            stack.extend(und[u] - seen)
        comps.append(comp)
    return comps
