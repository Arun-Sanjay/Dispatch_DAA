"""Dual-engine shadow simulation — the comparison bar's substance.

Runs the survival-optimal policy and the naive policy over an *identical* seeded call
schedule (common random numbers). The selected engine drives the live map; both engines'
metrics drive the diverging lives-saved counters.
"""
from __future__ import annotations

from policies import make_policy
from sim.domain import CallKind, CallStatus, MPDS, UNIT_NAME
from sim.generator import ScheduledCall, build_schedule, building_fire, highway_pileup
from sim.world import World


class DualEngine:
    def __init__(self, graph, optimal_policy="myopic", naive_policy="fcfs",
                 duration_s=7200, rate_per_min=1.5, seed=0):
        self.graph = graph
        self.rate_per_min = rate_per_min
        self.seed = seed
        schedule = build_schedule(graph, duration_s, rate_per_min, seed)
        self.optimal = World(graph, make_policy(optimal_policy), schedule, seed=seed,
                             name="optimal")
        self.naive = World(graph, make_policy(naive_policy), schedule, seed=seed,
                           name="naive")
        self.selected = "optimal"
        self.speed = 3.0  # sim-seconds advanced per real second (followable pace)

    def advance(self, dt: float) -> None:
        self.optimal.advance(dt)
        self.naive.advance(dt)

    def select(self, engine: str) -> None:
        if engine in ("optimal", "naive"):
            self.selected = engine

    def spawn(self, lon: float, lat: float, level: int, kind: int = 0) -> None:
        """Manually place one call (the user clicking the map). Always fires, even in manual mode."""
        lv = MPDS(max(0, min(5, int(level))))
        kd = CallKind(1 if kind else 0)
        for w in (self.optimal, self.naive):
            w.inject([ScheduledCall(w.t + 0.1, lon, lat, lv, kd, ambient=False)])

    def set_ambient(self, on: bool) -> None:
        """Toggle automatic Poisson call generation (off = manual mode)."""
        for w in (self.optimal, self.naive):
            w.ambient_on = bool(on)

    def calm(self) -> None:
        """Manual mode: stop ambient generation and drop unassigned calls — a clean slate."""
        for w in (self.optimal, self.naive):
            w.ambient_on = False
            for cid in list(w.calls.keys()):
                if w.calls[cid].status == CallStatus.PENDING:
                    del w.calls[cid]

    def load(self, rate_per_min: float, seconds: float) -> int:
        """Append a sustained burst of Poisson calls over the next `seconds` to both
        engines (identical stream) — used to stress the system during the demo."""
        t0 = self.optimal.t
        sched = build_schedule(self.graph, seconds, rate_per_min, seed=int(t0) + 7)
        burst = [ScheduledCall(t0 + sc.t, sc.lon, sc.lat, sc.level, sc.kind, ambient=False) for sc in sched]
        self.optimal.inject(list(burst))
        self.naive.inject(list(burst))
        return len(burst)

    def trigger(self, scenario: str) -> int:
        t0 = self.optimal.t + 1.0
        if scenario == "pileup":
            burst = highway_pileup(self.graph, t0, seed=int(t0))
        elif scenario == "fire":
            burst = building_fire(self.graph, t0, seed=int(t0))
        else:
            return 0
        self.optimal.inject(burst)
        self.naive.inject(burst)
        # tell the UI where the surge is, so the camera can fly in (the calls
        # themselves arrive spread over a few seconds, too sparse to detect client-side)
        clon = sum(c.lon for c in burst) / len(burst)
        clat = sum(c.lat for c in burst) / len(burst)
        ev = {"event": "surge", "scenario": scenario, "lon": clon, "lat": clat, "n": len(burst)}
        self.optimal.events.append(dict(ev))
        self.naive.events.append(dict(ev))
        return len(burst)

    @property
    def _current(self) -> World:
        return self.optimal if self.selected == "optimal" else self.naive

    def init_message(self) -> dict:
        w = self.optimal
        return {
            "type": "init",
            "center": self.graph.center,                 # [lat, lon]
            "bbox": self.graph.bbox,                      # [minlon,minlat,maxlon,maxlat]
            "source": self.graph.meta.get("source", "osm"),
            "stations": [{"id": s.id, "name": s.name, "lon": s.lon, "lat": s.lat}
                         for s in w.stations],
            "fleet": [{"id": u.id, "type": UNIT_NAME[u.type], "station": u.home_station}
                      for u in w.units.values()],
            "labels": {"optimal": self.optimal.policy.label, "naive": self.naive.policy.label},
        }

    def message(self) -> dict:
        snap = self._current.snapshot()
        ev_opt = self.optimal.drain_events()
        ev_naive = self.naive.drain_events()
        events = ev_opt if self.selected == "optimal" else ev_naive
        return {
            "type": "state",
            "engine": self.selected,
            "t": snap["t"],
            "speed": self.speed,
            "ambient": self._current.ambient_on,
            "units": snap["units"],
            "calls": snap["calls"],
            "events": events,
            "metrics": {"optimal": self.optimal.metrics.as_dict(),
                        "naive": self.naive.metrics.as_dict()},
        }
