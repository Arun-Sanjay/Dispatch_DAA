"""Rolling-horizon — coverage reserve sized by a short-term demand forecast.

A lightweight Poisson forecast of critical (Echo/Delta) arrivals over the next horizon
sets how many ALS units to hold back; otherwise it is the same max-weight matching.
This is the practical approximation of the (intractable) optimal sequential policy.
"""
from __future__ import annotations

import math

from policies.coverage_reserve import CoverageReservePolicy
from sim.domain import MPDS, MPDS_DISTRIBUTION


class RollingHorizonPolicy(CoverageReservePolicy):
    name = "rolling"
    label = "Rolling-horizon (forecast reserve)"

    def reserve_count(self, world) -> int:
        rate = world.recent_rate()  # calls per second, observed
        p_crit = MPDS_DISTRIBUTION[MPDS.ECHO] + MPDS_DISTRIBUTION[MPDS.DELTA]
        expected = rate * p_crit * world.config.horizon_s
        return max(world.config.als_reserve, int(math.ceil(expected)))
