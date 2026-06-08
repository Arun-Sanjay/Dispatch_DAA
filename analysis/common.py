"""Shared helpers + dark figure styling for the analysis experiments.

Run the suite with:  PYTHONPATH=backend backend/.venv/bin/python -m analysis.run_all
(the scripts also self-insert ../backend onto sys.path so they run standalone).
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

FIGDIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "docs", "figures"))
os.makedirs(FIGDIR, exist_ok=True)

INK = "#E6EDF3"
MUTED = "#8B98A9"
VOID = "#0A0E14"
PANEL = "#121821"
GRID = "#1F2A38"

POLICY_COLOR = {
    "fcfs": "#9AA6B5", "myopic": "#2DD4BF", "coverage": "#38BDF8", "rolling": "#34D399",
    "distance": "#FF7A1A",
}
SOLVER_COLOR = {
    "brute": "#FF2D3B", "bnb": "#FF7A1A", "hungarian": "#2DD4BF", "greedy": "#8B98A9",
}


def style() -> None:
    plt.rcParams.update({
        "figure.facecolor": VOID, "axes.facecolor": VOID, "savefig.facecolor": VOID,
        "text.color": INK, "axes.labelcolor": INK, "axes.titlecolor": INK,
        "xtick.color": MUTED, "ytick.color": MUTED, "axes.edgecolor": GRID,
        "grid.color": GRID, "grid.linewidth": 0.5, "font.family": "monospace",
        "font.size": 10, "axes.titlesize": 12, "axes.titleweight": "bold",
        "legend.facecolor": PANEL, "legend.edgecolor": GRID, "legend.framealpha": 0.9,
        "figure.dpi": 130,
    })


def save(fig, name: str) -> None:
    for ext in ("png", "svg"):
        fig.savefig(os.path.join(FIGDIR, f"{name}.{ext}"), bbox_inches="tight")
    plt.close(fig)
    print(f"  saved docs/figures/{name}.png + .svg")


def load_graph(travel_scale: float = 1.0):
    from sim.citygraph import RoadGraph
    return RoadGraph.load(travel_scale=travel_scale)


def run_world(graph, schedule, policy, duration=1800, dt=3.0, surges=None, seed=3):
    """Advance one policy over a schedule; inject surges at the given times."""
    from sim.generator import highway_pileup
    from sim.world import World

    w = World(graph, policy, schedule, seed=seed, name=getattr(policy, "name", "p"))
    surges = surges or []
    fired: set = set()
    t = 0.0
    while t < duration:
        w.advance(dt)
        t += dt
        for s in surges:
            if s not in fired and abs(t - s) < dt:
                w.inject(highway_pileup(graph, w.t + 1.0, seed=int(s)))
                fired.add(s)
    return w.metrics.as_dict()
