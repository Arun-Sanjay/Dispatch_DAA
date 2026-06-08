"""Fleet configuration — stations across central Bengaluru and their typed units.

Real hospital / station coordinates, snapped to the nearest graph node. ALS capacity
is deliberately scarce relative to Echo/Delta demand under surge — that scarcity is
exactly what makes the allocation decision (and the optimiser) matter.
"""
from __future__ import annotations

from sim.domain import Station, Unit, UnitStatus, UnitType, UNIT_NAME

# (name, lat, lon, [#ALS, #BLS, #RAPID, #FIRE])
STATION_SPECS = [
    ("Victoria Hospital", 12.9626, 77.5747, [1, 1, 0, 0]),
    ("Bowring Hospital", 12.9853, 77.6068, [1, 0, 1, 0]),
    ("St. Martha's Hospital", 12.9667, 77.5905, [0, 1, 0, 1]),
    ("Mallya Hospital", 12.9698, 77.5955, [1, 0, 1, 0]),
    ("HOSMAT Hospital", 12.9610, 77.6080, [0, 2, 1, 0]),
    ("Cubbon Park Station", 12.9763, 77.5929, [1, 1, 0, 1]),
]


def build_fleet(graph):
    """Return (stations, units) snapped onto the road graph."""
    stations: list[Station] = []
    units: list[Unit] = []
    counters = {ut: 0 for ut in UnitType}
    for sid, (name, lat, lon, counts) in enumerate(STATION_SPECS):
        node = graph.nearest_node(lon, lat)
        nlon, nlat = graph.coords[node]
        stations.append(Station(id=sid, name=name, lon=nlon, lat=nlat, node=node))
        for ut, cnt in zip((UnitType.ALS, UnitType.BLS, UnitType.RAPID, UnitType.FIRE), counts):
            for _ in range(cnt):
                counters[ut] += 1
                uid = f"{UNIT_NAME[ut]}-{counters[ut]:02d}"
                units.append(Unit(id=uid, type=ut, home_station=sid, node=node,
                                  lon=nlon, lat=nlat, status=UnitStatus.IDLE, phase="idle"))
    return stations, units
