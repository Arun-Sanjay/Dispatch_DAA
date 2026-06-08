"""DispatchPulse backend — FastAPI WebSocket simulation stream + Algorithm-Scope REST.

A single shared dual-engine simulation advances in a background task and broadcasts
JSON state deltas to all connected clients. Clients send commands (select engine,
trigger a surge, set speed, pause/reset). REST endpoints serve on-demand algorithm
traces for the visualizer.
"""
from __future__ import annotations

import asyncio
import random
import traceback
from contextlib import asynccontextmanager

import orjson
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app import algoscope
from sim.citygraph import RoadGraph
from sim.dual import DualEngine

TICK = 0.1          # real seconds per simulation tick
DEFAULT_RATE = 1.0  # ambient calls per minute (calm, followable)


class Manager:
    def __init__(self) -> None:
        self.graph: RoadGraph | None = None
        self.engine: DualEngine | None = None
        self.clients: set[WebSocket] = set()
        self.running = True

    def boot(self) -> None:
        self.graph = RoadGraph.load(travel_scale=0.55)
        self.engine = DualEngine(self.graph, rate_per_min=DEFAULT_RATE, seed=7)

    def reset(self, rate: float | None = None, seed: int | None = None) -> None:
        r = rate if rate is not None else (self.engine.rate_per_min if self.engine else DEFAULT_RATE)
        s = int(seed) if seed is not None else random.randint(0, 10**6)
        self.engine = DualEngine(self.graph, rate_per_min=r, seed=s)

    async def broadcast(self, text: str) -> None:
        for ws in list(self.clients):
            try:
                await ws.send_text(text)
            except Exception:
                self.clients.discard(ws)


mgr = Manager()


async def sim_loop() -> None:
    while True:
        await asyncio.sleep(TICK)
        if mgr.engine and mgr.running and mgr.clients:
            try:
                mgr.engine.advance(mgr.engine.speed * TICK)
                await mgr.broadcast(_state_text())
            except Exception:
                # never let one bad tick freeze the whole simulation
                traceback.print_exc()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    mgr.boot()
    task = asyncio.create_task(sim_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(title="DispatchPulse", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"],
                   allow_headers=["*"])


def _dumps(obj) -> str:
    return orjson.dumps(obj).decode()


def _state_text() -> str:
    msg = mgr.engine.message()
    msg["paused"] = not mgr.running
    return orjson.dumps(msg).decode()


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "nodes": mgr.graph.n if mgr.graph else 0,
            "source": mgr.graph.meta.get("source") if mgr.graph else None}


def handle_command(cmd: dict) -> None:
    eng = mgr.engine
    if eng is None:
        return
    c = cmd.get("cmd")
    if c == "select":
        eng.select(cmd.get("engine", "optimal"))
    elif c == "trigger":
        eng.trigger(cmd.get("scenario", "pileup"))
    elif c == "speed":
        eng.speed = max(1.0, min(40.0, float(cmd.get("value", 8.0))))
    elif c == "pause":
        mgr.running = False
    elif c == "play":
        mgr.running = True
    elif c == "reset":
        mgr.reset(cmd.get("rate"), cmd.get("seed"))
    elif c == "rate":
        mgr.reset(max(0.0, min(8.0, float(cmd.get("value", DEFAULT_RATE)))))
    elif c == "spawn":
        eng.spawn(float(cmd["lon"]), float(cmd["lat"]), int(cmd.get("level", 0)), int(cmd.get("kind", 0)))
    elif c == "calm":
        eng.calm()
    elif c == "ambient":
        eng.set_ambient(bool(cmd.get("on", True)))
    elif c == "load":
        eng.load(float(cmd.get("rate", 5.0)), float(cmd.get("seconds", 280.0)))


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket) -> None:
    await ws.accept()
    mgr.clients.add(ws)
    try:
        await ws.send_text(_dumps(mgr.engine.init_message()))
        await ws.send_text(_state_text())
        while True:
            raw = await ws.receive_text()
            try:
                handle_command(orjson.loads(raw))
            except Exception:
                traceback.print_exc()
    except WebSocketDisconnect:
        pass
    except Exception:
        traceback.print_exc()
    finally:
        mgr.clients.discard(ws)


# ---------------------------------------------------------------- Algorithm-Scope
@app.get("/api/algo/assignment")
def algo_assignment() -> dict:
    return algoscope.assignment_scope(mgr.engine)


@app.get("/api/algo/dijkstra")
def algo_dijkstra() -> dict:
    return algoscope.dijkstra_scope(mgr.engine)


@app.get("/api/algo/knapsack")
def algo_knapsack() -> dict:
    return algoscope.knapsack_scope(mgr.engine)


@app.get("/api/algo/floyd")
def algo_floyd() -> dict:
    return algoscope.floyd_scope(mgr.engine)


@app.get("/api/algo/complexity")
def algo_complexity(nmax: int = 9) -> dict:
    return algoscope.complexity_scope(nmax)
