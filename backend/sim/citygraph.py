"""Runtime road graph: loads the cached Bangalore network, snaps lat/lon to nodes,
and answers travel-time shortest-path queries using the hand-written Dijkstra.

Single-source results are memoised. Idle units sit at a handful of station nodes, so
the cache hit-rate is high; the cache is bounded so long shifts can't grow it without
limit.
"""
from __future__ import annotations

import json
import os
from collections import OrderedDict

import numpy as np
from scipy.spatial import cKDTree

from algorithms.graph.dijkstra import dijkstra, reconstruct_path

DEFAULT_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "data",
                            "bangalore_graph.json")
_SSSP_CACHE_CAP = 512


class RoadGraph:
    def __init__(self, coords, adj, meta=None):
        self.coords = coords                  # list[[lon, lat]]
        self.adj = adj                        # dict[int, list[(int, float)]]
        self.meta = meta or {}
        self.n = len(coords)
        arr = np.asarray(coords, dtype=float)
        self._kdt = cKDTree(arr)
        self._sssp: "OrderedDict[int, tuple]" = OrderedDict()
        self.center = self.meta.get("center", [12.9716, 77.5946])  # [lat, lon]
        self.bbox = [float(arr[:, 0].min()), float(arr[:, 1].min()),
                     float(arr[:, 0].max()), float(arr[:, 1].max())]  # [minlon,minlat,maxlon,maxlat]

    @classmethod
    def load(cls, path: str = DEFAULT_PATH, travel_scale: float = 1.0) -> "RoadGraph":
        """Load the cached graph. ``travel_scale`` compresses travel times for a
        legible live demo (e.g. 0.55); the analysis harness loads at 1.0 for honesty."""
        with open(os.path.abspath(path)) as f:
            d = json.load(f)
        n = d["n"]
        adj = {i: [(int(v), float(w) * travel_scale) for v, w in d["adj"][i]]
               for i in range(n)}
        meta = {k: v for k, v in d.items() if k not in ("coords", "adj", "n")}
        meta["travel_scale"] = travel_scale
        return cls(d["coords"], adj, meta)

    def nearest_node(self, lon: float, lat: float) -> int:
        _d, idx = self._kdt.query([lon, lat])
        return int(idx)

    def _tree(self, src: int):
        t = self._sssp.get(src)
        if t is None:
            t = dijkstra(self.adj, src)
            self._sssp[src] = t
            if len(self._sssp) > _SSSP_CACHE_CAP:
                self._sssp.popitem(last=False)  # evict oldest
        else:
            self._sssp.move_to_end(src)
        return t

    def travel_time(self, src_node: int, dst_node: int) -> float:
        dist, _prev = self._tree(src_node)
        return dist.get(dst_node, float("inf"))

    def route(self, src_node: int, dst_node: int):
        """Return (time_seconds, [[lon, lat], ...]). Empty coords if unreachable."""
        dist, prev = self._tree(src_node)
        if dst_node not in dist:
            return float("inf"), []
        path = reconstruct_path(prev, src_node, dst_node)
        return dist[dst_node], [self.coords[node] for node in path]

    def node_lonlat(self, node: int):
        return self.coords[node]
