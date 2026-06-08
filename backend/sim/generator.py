"""Poisson call generator with spatial hotspots and a realistic MPDS mix.

The full schedule for a run is pre-built from a seed so the optimal and naive engines
can consume an *identical* stream (common random numbers) — making the comparison
attributable to policy, not luck. Surge helpers inject correlated bursts (the demo).
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass

from sim.domain import CallKind, MPDS, MPDS_DISTRIBUTION


@dataclass
class ScheduledCall:
    t: float          # sim-seconds of arrival
    lon: float
    lat: float
    level: MPDS
    kind: CallKind
    ambient: bool = True   # False for user-placed / explicitly-triggered calls


def _hotspots(graph, rnd, k=5):
    idxs = rnd.sample(range(graph.n), k)
    return [(graph.coords[i][0], graph.coords[i][1], rnd.uniform(0.6, 1.5), 0.006)
            for i in idxs]


def build_schedule(graph, duration_s: float = 1800, rate_per_min: float = 6.0,
                   seed: int = 0) -> list[ScheduledCall]:
    """Homogeneous-Poisson arrivals over [0, duration_s] with spatial hotspots."""
    if rate_per_min <= 0:
        return []
    rnd = random.Random(seed)
    hot = _hotspots(graph, rnd)
    rate = rate_per_min / 60.0
    levels = list(MPDS)
    out: list[ScheduledCall] = []
    t = 0.0
    while True:
        t += -math.log(1.0 - rnd.random()) / rate   # exponential inter-arrival
        if t > duration_s:
            break
        h = rnd.choices(hot, weights=[x[2] for x in hot])[0]
        lon = h[0] + rnd.gauss(0, h[3])
        lat = h[1] + rnd.gauss(0, h[3])
        level = rnd.choices(levels, weights=MPDS_DISTRIBUTION)[0]
        out.append(ScheduledCall(t, lon, lat, level, CallKind.MEDICAL))
    return out


def highway_pileup(graph, t0: float, seed: int = 0) -> list[ScheduledCall]:
    """8 near-simultaneous calls, several Echo/Delta, clustered — the headline surge."""
    rnd = random.Random(seed + 999)
    clon, clat = graph.coords[rnd.randrange(graph.n)]
    spec = [MPDS.ECHO, MPDS.ECHO, MPDS.DELTA, MPDS.DELTA, MPDS.DELTA,
            MPDS.CHARLIE, MPDS.BRAVO, MPDS.ALPHA]
    return [ScheduledCall(t0 + k * 0.5, clon + rnd.gauss(0, 0.0016),
                          clat + rnd.gauss(0, 0.0016), level, CallKind.MEDICAL, ambient=False)
            for k, level in enumerate(spec)]


def building_fire(graph, t0: float, seed: int = 0) -> list[ScheduledCall]:
    """A fire incident plus correlated medical casualties."""
    rnd = random.Random(seed + 555)
    clon, clat = graph.coords[rnd.randrange(graph.n)]
    out = [ScheduledCall(t0, clon, clat, MPDS.DELTA, CallKind.FIRE, ambient=False),
           ScheduledCall(t0 + 1, clon + 0.001, clat, MPDS.DELTA, CallKind.FIRE, ambient=False)]
    for k in range(4):
        out.append(ScheduledCall(
            t0 + 2 + k, clon + rnd.gauss(0, 0.0015), clat + rnd.gauss(0, 0.0015),
            rnd.choice([MPDS.ECHO, MPDS.DELTA, MPDS.CHARLIE]), CallKind.MEDICAL, ambient=False))
    return out
