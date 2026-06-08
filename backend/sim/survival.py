"""The clinical survival objective — the intellectual spine of DispatchPulse.

``dispatch_value(unit, call, response_time)`` = severity_weight × survival_fraction ×
compatibility. Because survival decays non-linearly with response time and depends on
call type, maximising Σ value is *not* the same as minimising distance — which is the
whole point: 'send the nearest unit' is provably wrong under this objective.
"""
from __future__ import annotations

from sim.domain import (CallKind, MPDS, P_STAKE, SEVERITY_WEIGHT, UnitType)


def survival_fraction(level: MPDS, t_min: float) -> float:
    """Fraction of maximal survival retained at response time ``t_min`` minutes."""
    if level == MPDS.ECHO:
        # Valenzuela graphic model: survival% ≈ 67 − 5.5·t (CPR+defib+ACLS slopes),
        # normalised to its t=0 baseline. ~7–10%/min decline — the steepest curve.
        return max(0.0, (67.0 - 5.5 * t_min) / 67.0)
    if level == MPDS.DELTA:      # golden hour, gentler
        return max(0.0, 1.0 - 0.015 * t_min)
    if level == MPDS.CHARLIE:
        return max(0.0, 1.0 - 0.006 * t_min)
    if level == MPDS.BRAVO:
        return max(0.0, 1.0 - 0.002 * t_min)
    if level == MPDS.ALPHA:
        return max(0.0, 1.0 - 0.0006 * t_min)
    return 1.0                   # OMEGA — no time pressure


def compatibility(unit_type: UnitType, kind: CallKind, level: MPDS) -> float:
    """How well a unit type serves a call (0 = cannot serve)."""
    if kind == CallKind.FIRE:
        return 1.0 if unit_type == UnitType.FIRE else 0.0
    if unit_type == UnitType.FIRE:       # fire engine on a medical call: useless
        return 0.0
    if unit_type == UnitType.ALS:        # advanced life support handles anything medical
        return 1.0
    if unit_type == UnitType.RAPID:      # rapid responder: great for low acuity, partial for critical
        return 0.6 if level in (MPDS.ECHO, MPDS.DELTA) else 0.9
    if unit_type == UnitType.BLS:        # basic life support: can't defibrillate/intubate — poor for cardiac/major trauma
        return 0.4 if level in (MPDS.ECHO, MPDS.DELTA) else 1.0
    return 0.0


def dispatch_value(unit_type: UnitType, kind: CallKind, level: MPDS,
                   response_time_min: float) -> float:
    """The objective term for assigning this unit to this call."""
    comp = compatibility(unit_type, kind, level)
    if comp <= 0.0:
        return 0.0
    return SEVERITY_WEIGHT[level] * survival_fraction(level, response_time_min) * comp


def expected_lives(unit_type: UnitType, level: MPDS, kind: CallKind,
                   response_time_min: float) -> float:
    """Expected lives saved for a served call.

    = P(life at stake) × survival retained at arrival × the serving unit's *capability*.
    The capability factor is why dispatching a BLS to a cardiac arrest saves materially
    fewer lives than an ALS would — the effect the naive 'nearest unit' engine ignores.
    """
    cap = compatibility(unit_type, kind, level)
    if cap <= 0.0:
        return 0.0
    if kind == CallKind.FIRE:
        return 0.6 * max(0.0, 1.0 - 0.02 * response_time_min) * cap
    return P_STAKE[level] * survival_fraction(level, response_time_min) * cap
