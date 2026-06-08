"""Dispatch policies — same world, same value matrix, different decision rule.

The policy is the experiment: FCFS/nearest (naive) vs myopic-optimal vs coverage-aware
reserve vs rolling-horizon. They all plug into the same :class:`World`.
"""
from policies.coverage_reserve import CoverageReservePolicy
from policies.fcfs import FCFSPolicy
from policies.myopic import MyopicOptimalPolicy
from policies.rolling_horizon import RollingHorizonPolicy

POLICIES = {
    "fcfs": FCFSPolicy,
    "myopic": MyopicOptimalPolicy,
    "coverage": CoverageReservePolicy,
    "rolling": RollingHorizonPolicy,
}


def make_policy(name: str):
    return POLICIES[name]()
