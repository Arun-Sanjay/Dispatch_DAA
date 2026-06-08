"""The discrete-event simulation world.

One :class:`World` advances a single dispatch *policy* over a shared, seeded call
schedule: it spawns calls, runs the policy at each decision epoch, routes units along
real streets, captures survival when a unit reaches the scene, and times out calls that
are never reached. Two worlds sharing one schedule (common random numbers) are the
shadow simulation behind the comparison bar.
"""
from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass

from instrumentation.metrics import Metrics
from sim.domain import (Call, CallKind, CallStatus, LEVEL_NAME, MPDS, SEVERITY_WEIGHT,
                        UNIT_NAME, UnitStatus, CALL_TIMEOUT_S)
from sim.fleet import build_fleet
from sim.survival import compatibility, dispatch_value, expected_lives, survival_fraction


@dataclass
class SimConfig:
    decision_interval_s: float = 4.0     # re-solve assignment this often (sim-seconds)
    onscene_mean_s: float = 150.0        # mean on-scene service time
    onscene_std_s: float = 50.0
    als_reserve: int = 1                 # baseline ALS held back by reserve policies
    horizon_s: float = 150.0             # rolling-horizon forecast window


def _path_km(coords) -> float:
    import math
    tot = 0.0
    for a, b in zip(coords, coords[1:]):
        lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
        dlon, dlat = lon2 - lon1, lat2 - lat1
        h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
        tot += 2 * 6371.0 * math.asin(math.sqrt(h))
    return tot


def _interp_along(route, frac):
    """Point at arc-length fraction ``frac`` along a [[lon,lat],...] polyline."""
    if not route:
        return [0.0, 0.0]
    if len(route) == 1 or frac <= 0:
        return route[0]
    if frac >= 1:
        return route[-1]
    seglen = []
    total = 0.0
    for a, b in zip(route, route[1:]):
        d = ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5
        seglen.append(d)
        total += d
    if total == 0:
        return route[0]
    target = frac * total
    acc = 0.0
    for (a, b), d in zip(zip(route, route[1:]), seglen):
        if acc + d >= target:
            t = (target - acc) / d if d else 0.0
            return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        acc += d
    return route[-1]


class World:
    def __init__(self, graph, policy, schedule, seed=0, name="optimal"):
        self.graph = graph
        self.policy = policy
        self.name = name
        self.schedule = list(schedule)
        self.sched_i = 0
        self.t = 0.0
        self.stations, units = build_fleet(graph)
        self.units = {u.id: u for u in units}
        self.calls: dict[str, Call] = {}
        self.rng = random.Random(seed + 1)
        self.metrics = Metrics()
        self.config = SimConfig()
        self.events: list[dict] = []
        self.ambient_on = True    # when False, Poisson ambient calls are suppressed (manual mode)
        self.last_decision = None  # {units, calls} of the most recent non-empty decision epoch
        self.last_route = None     # {src, dst, unit, call, level} of the most recent dispatch
        self._next_decision = 0.0
        self._cid = 0
        self._arrivals = deque()  # recent arrival times for rate estimation

    # ------------------------------------------------------------------ clock
    def advance(self, dt: float) -> None:
        self.t += dt
        self._spawn_due()
        self._update_units()
        self._timeouts()
        if self.t >= self._next_decision:
            self._decide()
            self._next_decision = self.t + self.config.decision_interval_s
        self._prune()

    def recent_rate(self, window: float = 120.0) -> float:
        while self._arrivals and self._arrivals[0] < self.t - window:
            self._arrivals.popleft()
        return len(self._arrivals) / window if window else 0.0

    # ------------------------------------------------------------------ steps
    def _spawn_due(self) -> None:
        while self.sched_i < len(self.schedule) and self.schedule[self.sched_i].t <= self.t:
            sc = self.schedule[self.sched_i]
            self.sched_i += 1
            if sc.ambient and not self.ambient_on:
                continue  # manual mode: suppress automatic ambient calls (still consumed)
            node = self.graph.nearest_node(sc.lon, sc.lat)
            nlon, nlat = self.graph.coords[node]
            cid = f"C-{self._cid:03d}"
            self._cid += 1
            self.calls[cid] = Call(id=cid, kind=sc.kind, level=sc.level, lon=nlon,
                                   lat=nlat, node=node, t_arrival=self.t,
                                   status=CallStatus.PENDING)
            self.metrics.calls_total += 1
            self._arrivals.append(self.t)
            self.events.append({"event": "call_new", "id": cid, "level": LEVEL_NAME[sc.level],
                                "kind": int(sc.kind), "lon": nlon, "lat": nlat})

    def inject(self, scheduled) -> None:
        """Splice a surge burst into the unconsumed schedule (keeps it time-sorted)."""
        tail = self.schedule[self.sched_i:] + list(scheduled)
        tail.sort(key=lambda s: s.t)
        self.schedule = self.schedule[:self.sched_i] + tail

    def _start_route(self, u, coords, dur, phase, dest_node) -> None:
        u.route = coords
        u.route_duration = max(1.0, dur)
        u.route_start = self.t
        u.phase = phase
        u.dest_node = dest_node
        u.free_at = self.t + max(1.0, dur)

    def _update_units(self) -> None:
        for u in self.units.values():
            if u.status == UnitStatus.IDLE or self.t < u.free_at:
                continue
            if u.phase == "to_call":
                self._arrive_on_scene(u)
            elif u.phase == "on_scene":
                self._depart_scene(u)
            elif u.phase == "to_home":
                self._arrive_home(u)

    def _arrive_on_scene(self, u) -> None:
        call = self.calls.get(u.assigned_call)
        if call is None:
            self._send_home(u)
            return
        rt = self.t - call.t_arrival
        call.status = CallStatus.ONSCENE
        call.t_onscene = self.t
        call.response_time_s = rt
        call.lives_value = expected_lives(u.type, call.level, call.kind, rt / 60.0)
        self.metrics.record_served(call, rt)
        self.events.append({"event": "onscene", "unit": u.id, "call": call.id,
                            "response_s": round(rt, 1), "lives": round(call.lives_value, 3),
                            "level": LEVEL_NAME[call.level]})
        svc = max(30.0, self.rng.gauss(self.config.onscene_mean_s, self.config.onscene_std_s))
        u.status = UnitStatus.ONSCENE
        u.phase = "on_scene"
        u.route = []
        u.lon, u.lat, u.node = call.lon, call.lat, call.node
        u.free_at = self.t + svc

    def _depart_scene(self, u) -> None:
        call = self.calls.get(u.assigned_call)
        if call is not None:
            call.status = CallStatus.DONE
        u.assigned_call = None
        self._send_home(u)

    def _send_home(self, u) -> None:
        # return to the NEAREST station (faster redeploy than always going 'home')
        best = min(self.stations, key=lambda s: (s.lon - u.lon) ** 2 + (s.lat - u.lat) ** 2)
        dur, coords = self.graph.route(u.node, best.node)
        u.assigned_call = None
        u.status = UnitStatus.RETURNING
        if coords:
            self._start_route(u, coords, dur, "to_home", best.node)
        else:  # already at a station / unreachable — snap idle
            u.lon, u.lat, u.node = best.lon, best.lat, best.node
            self._make_idle(u)

    def _arrive_home(self, u) -> None:
        lon, lat = self.graph.coords[u.dest_node]
        u.lon, u.lat, u.node = lon, lat, u.dest_node
        self._make_idle(u)

    def _make_idle(self, u) -> None:
        u.status = UnitStatus.IDLE
        u.phase = "idle"
        u.route = []
        u.route_duration = 0.0
        u.assigned_call = None

    def _decide(self) -> None:
        decisions = self.policy.decide(self)
        # snapshot the candidate pool (idle units) before applying, for the rationale
        pool = [(u.id, u.type, u.node) for u in self.units.values() if u.status == UnitStatus.IDLE]
        # capture the live instance the policy actually solved — for the Algorithm-Scope
        pend = [(c.id, c.level, c.kind, c.node) for c in self.calls.values()
                if c.status == CallStatus.PENDING]
        if pool and pend:
            self.last_decision = {"units": pool, "calls": pend}
        dispatched = {uid: cid for uid, cid in decisions}
        for uid, cid in decisions:
            u = self.units.get(uid)
            c = self.calls.get(cid)
            if not u or not c or u.status != UnitStatus.IDLE or c.status != CallStatus.PENDING:
                continue
            dur, coords = self.graph.route(u.node, c.node)
            if not coords:
                continue
            self.last_route = {"src": u.node, "dst": c.node, "unit": u.id,
                               "call": c.id, "level": LEVEL_NAME[c.level]}
            rationale = self._rationale(c, u, dur, coords, pool, dispatched)
            u.assigned_call = cid
            u.status = UnitStatus.ENROUTE
            self._start_route(u, coords, dur, "to_call", c.node)
            c.status = CallStatus.ASSIGNED
            c.assigned_unit = uid
            c.t_assigned = self.t
            self.events.append({"event": "dispatch", "unit": uid, "call": cid,
                                "level": LEVEL_NAME[c.level], "unit_type": UNIT_NAME[u.type],
                                "route": coords, "duration": round(dur, 1),
                                "rationale": rationale})

    def _rationale(self, c, u, dur, coords, pool, dispatched) -> dict:
        """Explain why unit u was sent to call c: candidate scores, routing, counterfactual.

        Counterfactual references are computed honestly: ``nearest`` is the naive
        nearest-unit pick; ``best_avail`` is the highest-value unit *not already committed
        to another call this epoch* — so we never claim the optimiser 'should' have used a
        unit it correctly reserved for a more critical call elsewhere.
        """
        inf = float("inf")
        cands = []
        for uid, utype, unode in pool:
            comp = compatibility(utype, c.kind, c.level)
            tt = self.graph.travel_time(unode, c.node)
            ok = comp > 0 and tt != inf
            cands.append({
                "unit": uid, "type": UNIT_NAME[utype],
                "travel_min": round(tt / 60.0, 1) if ok else None,
                "capability": round(comp, 2),
                "value": round(dispatch_value(utype, c.kind, c.level, tt / 60.0), 1) if ok else 0.0,
                "lives": round(expected_lives(utype, c.level, c.kind, tt / 60.0), 2) if ok else 0.0,
                "ok": ok,
                "elsewhere": uid in dispatched and dispatched[uid] != c.id,
            })
        compatible = [x for x in cands if x["ok"]]
        nearest = min(compatible, key=lambda x: x["travel_min"], default=None)
        available = [x for x in compatible if not x["elsewhere"]]
        best_avail = max(available, key=lambda x: x["value"], default=None)
        chosen = next((x for x in cands if x["unit"] == u.id), None)
        chosen_lives = chosen["lives"] if chosen else round(expected_lives(u.type, c.level, c.kind, dur / 60.0), 2)

        crit = c.level in (MPDS.ECHO, MPDS.DELTA)
        out = []
        for x in sorted(cands, key=lambda z: (-z["value"], z["travel_min"] if z["travel_min"] is not None else 1e9)):
            tags = []
            if x["unit"] == u.id:
                tags.append("chosen")
            if best_avail and x["unit"] == best_avail["unit"]:
                tags.append("best")
            if nearest and x["unit"] == nearest["unit"]:
                tags.append("nearest")
            if x["elsewhere"]:
                tags.append("elsewhere")
            if not x["ok"]:
                reason = "can't serve this call type"
            elif crit and x["capability"] < 0.7:
                reason = "basic unit — limited for cardiac/trauma"
            elif x["elsewhere"]:
                reason = "committed to another call"
            else:
                reason = ""
            out.append({"unit": x["unit"], "type": x["type"], "travel_min": x["travel_min"],
                        "capability": x["capability"], "value": x["value"], "tags": tags, "reason": reason})

        def brief(x):
            return {"unit": x["unit"], "value": x["value"], "lives": x["lives"]} if x else None

        return {
            "engine": self.name,
            "severity": SEVERITY_WEIGHT[c.level],
            "chosen": {
                "unit": u.id, "type": UNIT_NAME[u.type], "travel_min": round(dur / 60.0, 1),
                "survival_pct": round(survival_fraction(c.level, dur / 60.0) * 100),
                "capability": round(compatibility(u.type, c.kind, c.level), 2),
                "lives": chosen_lives,
            },
            "route": {"km": round(_path_km(coords), 2), "eta_min": round(dur / 60.0, 1),
                      "segments": len(coords) - 1},
            "nearest": brief(nearest),
            "best_avail": brief(best_avail),
            "candidates": out[:6],
        }

    def _timeouts(self) -> None:
        for c in self.calls.values():
            if c.status == CallStatus.PENDING and self.t - c.t_arrival > CALL_TIMEOUT_S:
                c.status = CallStatus.TIMED_OUT
                self.metrics.record_timeout(c)
                self.events.append({"event": "timeout", "call": c.id,
                                    "level": LEVEL_NAME[c.level]})

    def _prune(self) -> None:
        dead = [cid for cid, c in self.calls.items()
                if c.status in (CallStatus.DONE, CallStatus.TIMED_OUT)
                and self.t - c.t_arrival > 45.0]
        for cid in dead:
            del self.calls[cid]

    # ------------------------------------------------------------------ output
    def _unit_pos(self, u):
        if u.route and u.route_duration > 0:
            frac = min(1.0, max(0.0, (self.t - u.route_start) / u.route_duration))
            p = _interp_along(u.route, frac)
            return p[0], p[1]
        return u.lon, u.lat

    def snapshot(self, include_routes=True) -> dict:
        units = []
        for u in self.units.values():
            lon, lat = self._unit_pos(u)
            d = {"id": u.id, "type": UNIT_NAME[u.type], "status": int(u.status),
                 "phase": u.phase, "lon": round(lon, 6), "lat": round(lat, 6),
                 "call": u.assigned_call,
                 "eta_s": round(max(0.0, u.free_at - self.t), 1)
                 if u.status == UnitStatus.ENROUTE else 0.0}
            if include_routes and u.route and u.status in (UnitStatus.ENROUTE, UnitStatus.RETURNING):
                d["route"] = u.route
                d["route_duration"] = round(u.route_duration, 1)
                d["route_elapsed"] = round(self.t - u.route_start, 1)
            units.append(d)

        calls = []
        for c in self.calls.values():
            if c.status == CallStatus.DONE:
                continue
            age = self.t - c.t_arrival
            if c.status in (CallStatus.PENDING, CallStatus.ASSIGNED, CallStatus.ENROUTE):
                surv = survival_fraction(c.level, age / 60.0)
            else:
                surv = survival_fraction(c.level, (c.response_time_s or age) / 60.0)
            calls.append({"id": c.id, "level": LEVEL_NAME[c.level], "kind": int(c.kind),
                          "lon": c.lon, "lat": c.lat, "status": int(c.status),
                          "age_s": round(age, 1), "survival": round(max(0.0, surv), 3),
                          "unit": c.assigned_unit})
        return {"t": round(self.t, 1), "units": units, "calls": calls}

    def drain_events(self) -> list[dict]:
        ev = self.events
        self.events = []
        return ev
