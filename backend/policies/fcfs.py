"""FCFS / nearest-available — the naive real-world baseline.

Handles calls in arrival order and sends the nearest *compatible* idle unit to each,
blind to severity and to survival decay. This is what systematically loses lives under
load: it will burn an ALS on a sprained ankle because it happened to be closest, then
have nothing left for the cardiac arrest two zones over.
"""
from __future__ import annotations

from policies.base import idle_units, pending_calls
from sim.survival import compatibility


class FCFSPolicy:
    name = "fcfs"
    label = "Naive (nearest-available)"

    def decide(self, world):
        units = idle_units(world)
        calls = sorted(pending_calls(world), key=lambda c: c.t_arrival)
        used: set[str] = set()
        out: list[tuple[str, str]] = []
        for c in calls:
            best = None
            best_tt = float("inf")
            for u in units:
                if u.id in used or compatibility(u.type, c.kind, c.level) <= 0.0:
                    continue
                tt = world.graph.travel_time(u.node, c.node)
                if tt < best_tt:
                    best_tt = tt
                    best = u
            if best is not None:
                out.append((best.id, c.id))
                used.add(best.id)
        return out
