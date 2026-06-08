"""Myopic-optimal — solve each snapshot's assignment optimally, no lookahead.

Builds the survival-value matrix over idle units × pending calls and takes the
max-weight matching (Hungarian). Optimal for the instant; it just can't see the future,
which is the gap the coverage/rolling policies try to close.
"""
from __future__ import annotations

from policies.base import (idle_units, maximize_assignment, pending_calls, value_matrix)


class MyopicOptimalPolicy:
    name = "myopic"
    label = "Survival-optimal (myopic)"

    def decide(self, world):
        units = idle_units(world)
        calls = pending_calls(world)
        if not units or not calls:
            return []
        V = value_matrix(world, units, calls)
        pairs = maximize_assignment(V)
        return [(units[i].id, calls[j].id) for (i, j) in pairs]
