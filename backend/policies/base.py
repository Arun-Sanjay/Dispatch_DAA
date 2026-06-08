"""Shared policy machinery: the survival-value matrix and max-weight assignment.

Every policy builds the same matrix ``V[i][j]`` = survival value of sending idle unit i
to pending call j (0 if incompatible or unreachable). They differ only in how they turn
that matrix into commitments — which is precisely the comparison the project studies.
"""
from __future__ import annotations

from algorithms.assignment.hungarian import hungarian_assignment
from sim.domain import CallStatus, UnitStatus
from sim.survival import compatibility, dispatch_value

# Anti-starvation: per-minute value a waiting call accrues so a long-stranded
# low-priority call is eventually served before it times out (the 'wait-time' term
# of the triage key). Small enough never to outrank a fresh Echo/Delta.
AGING_WEIGHT = 1.5


def idle_units(world):
    return [u for u in world.units.values() if u.status == UnitStatus.IDLE]


def pending_calls(world):
    return [c for c in world.calls.values() if c.status == CallStatus.PENDING]


def candidate(world, unit, call):
    """(value, travel_seconds) of sending unit→call; (0, inf) if it can't serve."""
    if compatibility(unit.type, call.kind, call.level) <= 0.0:
        return 0.0, float("inf")
    tt = world.graph.travel_time(unit.node, call.node)
    if tt == float("inf"):
        return 0.0, float("inf")
    return dispatch_value(unit.type, call.kind, call.level, tt / 60.0), tt


def value_matrix(world, units, calls):
    V = [[0.0] * len(calls) for _ in units]
    ages = [max(0.0, world.t - c.t_arrival) / 60.0 for c in calls]
    for i, u in enumerate(units):
        for j, c in enumerate(calls):
            v = candidate(world, u, c)[0]
            if v > 0.0:
                v += AGING_WEIGHT * ages[j]
            V[i][j] = v
    return V


def maximize_assignment(V):
    """Max-weight matching on a rectangular matrix via Hungarian on a padded square.

    Returns the list of (row, col) pairs with strictly positive value.
    """
    n = len(V)
    m = len(V[0]) if n else 0
    if n == 0 or m == 0:
        return []
    size = max(n, m)
    top = max((V[i][j] for i in range(n) for j in range(m)), default=0.0) + 1.0
    cost = [[top - (V[i][j] if (i < n and j < m) else 0.0) for j in range(size)]
            for i in range(size)]
    assign, _total = hungarian_assignment(cost)
    pairs = []
    for i in range(n):
        j = assign[i]
        if j < m and V[i][j] > 0.0:
            pairs.append((i, j))
    return pairs
