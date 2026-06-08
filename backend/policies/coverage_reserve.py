"""Coverage-aware reserve — myopic, but protect scarce ALS capacity.

When idle ALS units are at or below the reserve threshold, sending one to a low/medium
acuity call is heavily discouraged, so an ALS stays available for the Echo/Delta call
that may arrive moments later. Implemented by down-weighting (ALS → low-severity)
entries before the same max-weight matching.
"""
from __future__ import annotations

from policies.base import (idle_units, maximize_assignment, pending_calls, value_matrix)
from sim.domain import CallKind, MPDS, UnitType


class CoverageReservePolicy:
    name = "coverage"
    label = "Coverage-aware reserve"

    def reserve_count(self, world) -> int:
        return world.config.als_reserve

    def decide(self, world):
        units = idle_units(world)
        calls = pending_calls(world)
        if not units or not calls:
            return []
        V = value_matrix(world, units, calls)
        idle_als = sum(1 for u in units if u.type == UnitType.ALS)
        reserve = self.reserve_count(world)
        if idle_als <= reserve:
            for i, u in enumerate(units):
                if u.type != UnitType.ALS:
                    continue
                for j, c in enumerate(calls):
                    low = c.kind == CallKind.MEDICAL and c.level >= MPDS.CHARLIE
                    if low:
                        V[i][j] *= 0.04  # keep the ALS in reserve for criticals
        pairs = maximize_assignment(V)
        return [(units[i].id, calls[j].id) for (i, j) in pairs]
