"""Step-trace protocol shared by every hand-implemented algorithm.

When an algorithm is handed a :class:`Tracer`, it records structured,
JSON-serializable step events. The frontend "Algorithm-Scope" replays these as
live animation (Dijkstra wavefront, branch-and-bound tree, Hungarian matrix, ...).

Tracing is opt-in and effectively zero-cost when disabled, so the *same* algorithm
code runs both in the fast simulation hot-path (no tracer) and in the visualizer.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class Tracer:
    """Collects ordered algorithm steps. Truthiness gates the hot-path: ``if tracer:``."""

    name: str = ""
    events: list[dict[str, Any]] = field(default_factory=list)
    enabled: bool = True
    max_events: int = 200_000  # safety cap so a pathological instance can't OOM

    def emit(self, kind: str, **payload: Any) -> None:
        """Record one step. ``kind`` tags the event for the UI; payload is its data."""
        if self.enabled and len(self.events) < self.max_events:
            self.events.append({"step": len(self.events), "kind": kind, **payload})

    def __bool__(self) -> bool:
        return self.enabled

    def to_list(self) -> list[dict[str, Any]]:
        return self.events
