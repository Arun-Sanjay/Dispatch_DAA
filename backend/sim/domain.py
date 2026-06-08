"""Domain model — MPDS triage levels, heterogeneous units, calls, stations.

Distributions and weights are calibrated to published dispatch patterns (most calls
Alpha/Bravo, few Echo); the data is synthetic, not a live operational feed.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import IntEnum
from typing import Optional


class MPDS(IntEnum):
    """Medical Priority Dispatch System determinant levels (Echo → Omega)."""
    ECHO = 0      # immediate life threat (cardiac/respiratory arrest)
    DELTA = 1     # life-threatening (major trauma, anaphylaxis)
    CHARLIE = 2   # potentially life-threatening (chest pain)
    BRAVO = 3     # moderate, urgent (fractures)
    ALPHA = 4     # low priority, stable (minor injuries)
    OMEGA = 5     # referral / non-emergency


class UnitType(IntEnum):
    ALS = 0   # advanced life support — the scarce, high-capability resource
    BLS = 1   # basic life support
    RAPID = 2  # rapid-response vehicle
    FIRE = 3  # fire engine


class CallKind(IntEnum):
    MEDICAL = 0
    FIRE = 1


class UnitStatus(IntEnum):
    IDLE = 0
    ENROUTE = 1
    ONSCENE = 2
    RETURNING = 3


class CallStatus(IntEnum):
    PENDING = 0
    ASSIGNED = 1
    ENROUTE = 2
    ONSCENE = 3
    DONE = 4
    TIMED_OUT = 5


LEVEL_NAME = {
    MPDS.ECHO: "ECHO", MPDS.DELTA: "DELTA", MPDS.CHARLIE: "CHARLIE",
    MPDS.BRAVO: "BRAVO", MPDS.ALPHA: "ALPHA", MPDS.OMEGA: "OMEGA",
}
UNIT_NAME = {UnitType.ALS: "ALS", UnitType.BLS: "BLS",
             UnitType.RAPID: "RAPID", UnitType.FIRE: "FIRE"}

# Severity weight per level — what one unit of survival is "worth".
SEVERITY_WEIGHT = {
    MPDS.ECHO: 100.0, MPDS.DELTA: 60.0, MPDS.CHARLIE: 30.0,
    MPDS.BRAVO: 12.0, MPDS.ALPHA: 4.0, MPDS.OMEGA: 1.0,
}

# Probability a life is genuinely at stake (drives the lives-saved accounting).
P_STAKE = {
    MPDS.ECHO: 0.90, MPDS.DELTA: 0.45, MPDS.CHARLIE: 0.18,
    MPDS.BRAVO: 0.05, MPDS.ALPHA: 0.01, MPDS.OMEGA: 0.0,
}

# Realistic call mix: mostly Alpha/Bravo, few Echo (must align with MPDS order).
MPDS_DISTRIBUTION = [0.05, 0.10, 0.20, 0.30, 0.30, 0.05]

# A high-priority call is "late" if not reached within this window (the 8-min standard).
RESPONSE_STANDARD_S = 8 * 60
# Hard timeout after which an unreached call is lost.
CALL_TIMEOUT_S = 15 * 60


@dataclass
class Station:
    id: int
    name: str
    lon: float
    lat: float
    node: int


@dataclass
class Unit:
    id: str
    type: UnitType
    home_station: int
    node: int
    lon: float
    lat: float
    status: UnitStatus = UnitStatus.IDLE
    assigned_call: Optional[str] = None
    # active route, for street-following animation on the client
    route: list = field(default_factory=list)        # [[lon, lat], ...]
    route_duration: float = 0.0                       # seconds end-to-end
    route_start: float = 0.0                          # sim-time the route began
    dest_node: Optional[int] = None
    phase: str = "idle"                               # idle | to_call | on_scene | to_home
    free_at: float = 0.0                              # sim-time the unit is free again


@dataclass
class Call:
    id: str
    kind: CallKind
    level: MPDS
    lon: float
    lat: float
    node: int
    t_arrival: float
    status: CallStatus = CallStatus.PENDING
    assigned_unit: Optional[str] = None
    t_assigned: Optional[float] = None
    t_onscene: Optional[float] = None
    response_time_s: Optional[float] = None
    lives_value: float = 0.0   # expected lives captured when served (or 0 if lost)
