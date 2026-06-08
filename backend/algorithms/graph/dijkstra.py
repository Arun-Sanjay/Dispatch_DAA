"""Dijkstra's single-source shortest path — greedy (DAA Unit IV).

Computes travel-time shortest paths on the road graph: this feeds
``response_time(u, c)``, which feeds the survival objective. With the hand-written
binary heap and lazy deletion of stale entries the cost is O((V + E) log V).
"""
from __future__ import annotations

import math
from typing import Optional

from algorithms.heap import BinaryHeap
from algorithms.trace import Tracer

Adj = dict[int, list[tuple[int, float]]]
INF = math.inf


def dijkstra(
    adj: Adj,
    source: int,
    target: Optional[int] = None,
    tracer: Optional[Tracer] = None,
) -> tuple[dict[int, float], dict[int, int]]:
    """Return (dist, prev). If ``target`` is given, stops once it is settled."""
    dist: dict[int, float] = {source: 0.0}
    prev: dict[int, int] = {}
    visited: set[int] = set()
    pq = BinaryHeap()
    pq.push(0.0, source)
    if tracer:
        tracer.emit("init", source=source, target=target)

    while len(pq):
        d, u = pq.pop()
        if u in visited:  # lazy deletion: skip an out-of-date heap entry
            continue
        visited.add(u)
        if tracer:
            tracer.emit("settle", node=u, dist=d, order=len(visited))
        if target is not None and u == target:
            break
        for v, w in adj.get(u, ()):  # relax outgoing edges
            nd = d + w
            if nd < dist.get(v, INF):
                dist[v] = nd
                prev[v] = u
                pq.push(nd, v)
                if tracer:
                    tracer.emit("relax", frm=u, to=v, weight=w, new_dist=nd)
    return dist, prev


def reconstruct_path(prev: dict[int, int], source: int, target: int) -> list[int]:
    """Walk predecessor links target→source; returns [] if target is unreachable."""
    if target != source and target not in prev:
        return []
    path = [target]
    while path[-1] != source:
        path.append(prev[path[-1]])
    path.reverse()
    return path
