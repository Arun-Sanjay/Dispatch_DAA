"""Hungarian (Kuhn–Munkres) assignment — exact **and** polynomial, O(n³).

This is *the* surprise of the project: the assignment problem is combinatorial yet
solvable in polynomial time — unlike the sequential dispatch MDP that wraps it.

Two hand-implemented variants, both minimising total cost on a square matrix and
agreeing on the optimum:
  * :func:`hungarian_assignment` — the potentials / shortest-augmenting-path form
    (compact, numerically robust); the engine's default exact solver.
  * :func:`hungarian_munkres` — the classic cost-matrix reduction with starred zeros
    and covering lines; emits rich matrix snapshots for the Algorithm-Scope animation.
"""
from __future__ import annotations

import math
from typing import Optional

from algorithms.trace import Tracer

INF = math.inf
EPS = 1e-9


def hungarian_assignment(cost, tracer: Optional[Tracer] = None):
    """O(n³) potentials method (e-maxx form). Returns (assignment, total)."""
    n = len(cost)
    if n == 0:
        return [], 0.0
    u = [0.0] * (n + 1)
    v = [0.0] * (n + 1)
    p = [0] * (n + 1)
    way = [0] * (n + 1)
    for i in range(1, n + 1):
        p[0] = i
        j0 = 0
        minv = [INF] * (n + 1)
        used = [False] * (n + 1)
        while True:
            used[j0] = True
            i0 = p[j0]
            delta = INF
            j1 = -1
            for j in range(1, n + 1):
                if not used[j]:
                    cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
                    if cur < minv[j]:
                        minv[j] = cur
                        way[j] = j0
                    if minv[j] < delta:
                        delta = minv[j]
                        j1 = j
            for j in range(n + 1):
                if used[j]:
                    u[p[j]] += delta
                    v[j] -= delta
                else:
                    minv[j] -= delta
            j0 = j1
            if p[j0] == 0:
                break
        if tracer:
            tracer.emit("augment_row", row=i - 1)
        while j0:
            j1 = way[j0]
            p[j0] = p[j1]
            j0 = j1
    assign = [0] * n
    for j in range(1, n + 1):
        if p[j] > 0:
            assign[p[j] - 1] = j - 1
    total = sum(cost[i][assign[i]] for i in range(n))
    return assign, total


def _snap(C):
    return [[round(x, 2) for x in row] for row in C]


def _marks(star):
    n = len(star)
    return [[i, j] for i in range(n) for j in range(n) if star[i][j]]


def hungarian_munkres(cost, tracer: Optional[Tracer] = None):
    """Classic matrix algorithm (row/col reduction, star, prime, cover, augment)."""
    n = len(cost)
    if n == 0:
        return [], 0.0
    C = [[float(cost[i][j]) for j in range(n)] for i in range(n)]
    for i in range(n):  # row reduction
        m = min(C[i])
        for j in range(n):
            C[i][j] -= m
    for j in range(n):  # column reduction
        m = min(C[i][j] for i in range(n))
        if m:
            for i in range(n):
                C[i][j] -= m
    if tracer:
        tracer.emit("reduce", matrix=_snap(C))

    star = [[False] * n for _ in range(n)]
    rcov = [False] * n
    ccov = [False] * n
    for i in range(n):  # greedy initial starring of independent zeros
        for j in range(n):
            if -EPS < C[i][j] < EPS and not rcov[i] and not ccov[j]:
                star[i][j] = True
                rcov[i] = True
                ccov[j] = True
    rcov = [False] * n
    ccov = [False] * n
    prime = [[False] * n for _ in range(n)]

    def find_uncovered_zero():
        for i in range(n):
            if rcov[i]:
                continue
            Ci = C[i]
            for j in range(n):
                if not ccov[j] and -EPS < Ci[j] < EPS:
                    return i, j
        return None

    def star_in_col(j):
        for i in range(n):
            if star[i][j]:
                return i
        return -1

    def star_in_row(i):
        for j in range(n):
            if star[i][j]:
                return j
        return -1

    def prime_in_row(i):
        for j in range(n):
            if prime[i][j]:
                return j
        return -1

    while True:
        # Step 3 — cover every column that contains a starred zero
        for i in range(n):
            rcov[i] = False
        for j in range(n):
            ccov[j] = False
        for i in range(n):
            for j in range(n):
                if star[i][j]:
                    ccov[j] = True
        if tracer:
            tracer.emit("cover", rcov=list(rcov), ccov=list(ccov), stars=_marks(star))
        if sum(ccov) >= n:
            break
        while True:
            z = find_uncovered_zero()
            while z is None:  # Step 6 — add/subtract the smallest uncovered value
                m = min(C[i][j] for i in range(n) for j in range(n)
                        if not rcov[i] and not ccov[j])
                for i in range(n):
                    for j in range(n):
                        if rcov[i]:
                            C[i][j] += m
                        if not ccov[j]:
                            C[i][j] -= m
                if tracer:
                    tracer.emit("adjust", delta=round(m, 3), matrix=_snap(C))
                z = find_uncovered_zero()
            i, j = z
            prime[i][j] = True
            sj = star_in_row(i)
            if sj != -1:  # Step 4 — cover this row, uncover the star's column
                rcov[i] = True
                ccov[sj] = False
                if tracer:
                    tracer.emit("prime_cover", row=i, col=j, star_col=sj)
            else:  # Step 5 — build alternating path and augment
                path = [(i, j)]
                while True:
                    r = star_in_col(path[-1][1])
                    if r == -1:
                        break
                    path.append((r, path[-1][1]))
                    path.append((r, prime_in_row(r)))
                for (r, c) in path:
                    star[r][c] = not star[r][c]
                for r in range(n):
                    for c in range(n):
                        prime[r][c] = False
                if tracer:
                    tracer.emit("augment", path=[[r, c] for r, c in path], stars=_marks(star))
                break

    assign = [star_in_row(i) for i in range(n)]
    total = sum(cost[i][assign[i]] for i in range(n))
    return assign, total
