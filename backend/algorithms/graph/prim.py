"""Prim's minimum spanning tree — greedy (DAA Unit IV).

Builds the minimum-cost backbone for the coverage / redeployment network.
O(E log V) with the hand-written binary heap.
"""
from __future__ import annotations

from typing import Optional

from algorithms.heap import BinaryHeap
from algorithms.trace import Tracer

Adj = dict[int, list[tuple[int, float]]]


def prim_mst(nodes: list[int], adj: Adj, start: Optional[int] = None,
             tracer: Optional[Tracer] = None) -> tuple[list[tuple[int, int, float]], float]:
    """Return (edges, total_weight). ``adj`` is assumed symmetric (undirected)."""
    if not nodes:
        return [], 0.0
    start = nodes[0] if start is None else start
    in_tree = {start}
    edges: list[tuple[int, int, float]] = []
    total = 0.0
    pq = BinaryHeap()
    for v, w in adj.get(start, ()):
        pq.push(w, (start, v))
    if tracer:
        tracer.emit("start", node=start)
    while len(pq) and len(in_tree) < len(nodes):
        w, (u, v) = pq.pop()
        if v in in_tree:  # lazy deletion
            continue
        in_tree.add(v)
        edges.append((u, v, w))
        total += w
        if tracer:
            tracer.emit("add_edge", frm=u, to=v, weight=w)
        for x, wx in adj.get(v, ()):
            if x not in in_tree:
                pq.push(wx, (v, x))
    return edges, total
