"""Per-engine outcome metrics — the substance behind the comparison bar.

``lives_saved`` accumulates expected lives captured at on-scene arrival (P(life at
stake) × survival retained); ``lives_lost`` accumulates the complementary shortfall
plus the full stake of every timed-out call. ``late_rate`` is the high-priority
fraction not reached within the 8-minute standard.
"""
from __future__ import annotations

from dataclasses import dataclass

from sim.domain import (CallKind, MPDS, P_STAKE, RESPONSE_STANDARD_S)


def _full_stake(call) -> float:
    return 0.6 if call.kind == CallKind.FIRE else P_STAKE[call.level]


def _is_high_priority(call) -> bool:
    return call.kind == CallKind.FIRE or call.level in (MPDS.ECHO, MPDS.DELTA, MPDS.CHARLIE)


@dataclass
class Metrics:
    calls_total: int = 0
    served: int = 0
    timed_out: int = 0
    lives_saved: float = 0.0
    lives_lost: float = 0.0
    late_high: int = 0
    high_total: int = 0
    resp_sum: float = 0.0

    def record_served(self, call, response_s: float) -> None:
        self.served += 1
        self.lives_saved += call.lives_value
        self.lives_lost += max(0.0, _full_stake(call) - call.lives_value)
        self.resp_sum += response_s
        if _is_high_priority(call):
            self.high_total += 1
            if response_s > RESPONSE_STANDARD_S:
                self.late_high += 1

    def record_timeout(self, call) -> None:
        self.timed_out += 1
        self.lives_lost += _full_stake(call)
        if _is_high_priority(call):
            self.high_total += 1
            self.late_high += 1

    def as_dict(self) -> dict:
        avg = self.resp_sum / self.served if self.served else 0.0
        return {
            "lives_saved": round(self.lives_saved, 2),
            "lives_lost": round(self.lives_lost, 2),
            "served": self.served,
            "timed_out": self.timed_out,
            "calls_total": self.calls_total,
            "late_high": self.late_high,
            "high_total": self.high_total,
            "late_rate": round(self.late_high / self.high_total, 3) if self.high_total else 0.0,
            "avg_response_s": round(avg, 1),
        }
