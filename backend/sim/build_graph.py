"""Build the Bangalore road graph (offline) → ``data/bangalore_graph.json``.

Fetches a real drive network around central Bengaluru with OSMnx, annotates edges
with travel time (seconds), keeps the largest strongly-connected component so every
node can reach every other, relabels nodes to ``0..N-1``, and writes a compact JSON
that the runtime loads. Falls back to a synthetic street grid if OSM is unavailable.

Run:  PYTHONPATH=backend backend/.venv/bin/python -m sim.build_graph
"""
from __future__ import annotations

import json
import math
import os
import random

CENTER_LAT, CENTER_LON = 12.9716, 77.5946  # MG Road / Cubbon Park, Bengaluru
DIST_M = 4000

_DATA = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))
OUT = os.path.join(_DATA, "bangalore_graph.json")


def _haversine(a: list[float], b: list[float]) -> float:
    """Metres between two [lon, lat] points."""
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    dlon, dlat = lon2 - lon1, lat2 - lat1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * 6_371_000 * math.asin(math.sqrt(h))


def _save(coords, adj, meta) -> None:
    os.makedirs(_DATA, exist_ok=True)
    with open(OUT, "w") as f:
        json.dump({"coords": coords, "adj": adj, "n": len(coords), **meta}, f)
    print(f"[build_graph] wrote {OUT}: {len(coords)} nodes, "
          f"{sum(len(a) for a in adj)} edges  ({meta.get('source')})")


def build_from_osm() -> None:
    import osmnx as ox

    print("[build_graph] fetching OSM drive network around Bengaluru…")
    G = ox.graph_from_point((CENTER_LAT, CENTER_LON), dist=DIST_M,
                            network_type="drive", simplify=True)

    add_speeds = getattr(ox, "add_edge_speeds", None) or ox.routing.add_edge_speeds
    add_times = getattr(ox, "add_edge_travel_times", None) or ox.routing.add_edge_travel_times
    G = add_speeds(G)
    G = add_times(G)

    try:
        G = ox.truncate.largest_component(G, strongly=True)
    except Exception:
        import networkx as nx
        G = G.subgraph(max(nx.strongly_connected_components(G), key=len)).copy()

    mapping = {osmid: i for i, osmid in enumerate(G.nodes())}
    n = len(mapping)
    coords: list = [None] * n
    for osmid, data in G.nodes(data=True):
        coords[mapping[osmid]] = [round(float(data["x"]), 6), round(float(data["y"]), 6)]

    best: dict[tuple[int, int], float] = {}
    for u, v, data in G.edges(data=True):
        w = float(data.get("travel_time") or data.get("length") or 1.0)
        key = (mapping[u], mapping[v])
        if key not in best or w < best[key]:
            best[key] = w
    adj: list = [[] for _ in range(n)]
    for (iu, iv), w in best.items():
        adj[iu].append([iv, round(w, 2)])

    _save(coords, adj, {"center": [CENTER_LAT, CENTER_LON], "dist": DIST_M, "source": "osm"})


def build_synthetic(rows: int = 44, cols: int = 44) -> None:
    """A plausible irregular street grid over a ~5 km box — offline fallback."""
    span = 0.045
    rnd = random.Random(7)
    idx: dict[tuple[int, int], int] = {}
    coords: list = []
    for r in range(rows):
        for c in range(cols):
            lat = CENTER_LAT - span / 2 + span * r / (rows - 1)
            lon = CENTER_LON - span / 2 + span * c / (cols - 1)
            # jitter so streets aren't a perfect lattice
            lat += (rnd.random() - 0.5) * span / rows * 0.5
            lon += (rnd.random() - 0.5) * span / cols * 0.5
            idx[(r, c)] = len(coords)
            coords.append([round(lon, 6), round(lat, 6)])

    SPEED = 8.3  # m/s ≈ 30 km/h
    adj: list = [[] for _ in coords]
    for r in range(rows):
        for c in range(cols):
            u = idx[(r, c)]
            for dr, dc in ((0, 1), (1, 0)):
                nr, nc = r + dr, c + dc
                if nr < rows and nc < cols and rnd.random() > 0.12:
                    v = idx[(nr, nc)]
                    w = round(_haversine(coords[u], coords[v]) / SPEED, 2)
                    adj[u].append([v, w])
                    adj[v].append([u, w])
    _save(coords, adj, {"center": [CENTER_LAT, CENTER_LON],
                        "dist": int(span * 111_000 / 2), "source": "synthetic"})


if __name__ == "__main__":
    try:
        build_from_osm()
    except Exception as exc:  # noqa: BLE001
        print(f"[build_graph] OSM build failed ({exc!r}); generating synthetic graph")
        build_synthetic()
