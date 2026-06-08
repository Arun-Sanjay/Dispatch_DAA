"""Correctness tests for the hand-implemented DAA core — each vs. an oracle.

Oracles: SciPy ``linear_sum_assignment`` for assignment, NetworkX for shortest paths
and MST. These libraries appear *only here*, never in the engine.
"""
from __future__ import annotations

import math
import random

import networkx as nx
import numpy as np
from scipy.optimize import linear_sum_assignment

from algorithms.assignment.branch_and_bound import branch_and_bound_assignment
from algorithms.assignment.brute_force import brute_force_assignment
from algorithms.assignment.greedy import greedy_assignment
from algorithms.assignment.hungarian import hungarian_assignment, hungarian_munkres
from algorithms.assignment.mcmf import mcmf_assignment
from algorithms.graph.dfs_bfs import (bfs_layers, connected_components,
                                      dfs_preorder, reachable_within)
from algorithms.graph.dijkstra import dijkstra, reconstruct_path
from algorithms.graph.floyd_warshall import floyd_warshall
from algorithms.graph.prim import prim_mst
from algorithms.graph.toposort import topological_sort
from algorithms.heap import BinaryHeap
from algorithms.knapsack import knapsack_01, knapsack_memo, subset_sum
from algorithms.sorting import counting_sort, heapsort, merge_sort, quick_sort


# ---------------------------------------------------------------- helpers
def random_digraph(n, p, seed, wmax=20):
    rnd = random.Random(seed)
    adj = {i: [] for i in range(n)}
    G = nx.DiGraph()
    G.add_nodes_from(range(n))
    for u in range(n):
        for v in range(n):
            if u != v and rnd.random() < p:
                w = float(rnd.randint(1, wmax))
                adj[u].append((v, w))
                G.add_edge(u, v, weight=w)
    return adj, G


def random_cost(n, seed):
    rnd = random.Random(seed)
    return [[float(rnd.randint(1, 50)) for _ in range(n)] for _ in range(n)]


def optimal_cost(cost):
    a = np.array(cost, dtype=float)
    r, c = linear_sum_assignment(a)
    return float(a[r, c].sum())


# ---------------------------------------------------------------- data structures
def test_binary_heap_pop_order():
    rnd = random.Random(1)
    data = [rnd.random() for _ in range(200)]
    h = BinaryHeap()
    for i, x in enumerate(data):
        h.push(x, i)
    assert [h.pop()[0] for _ in range(len(data))] == sorted(data)


# ---------------------------------------------------------------- graph
def test_dijkstra_vs_networkx():
    for seed in range(8):
        adj, G = random_digraph(30, 0.2, seed)
        dist, prev = dijkstra(adj, 0)
        ref = nx.single_source_dijkstra_path_length(G, 0)
        assert set(dist) == set(ref)
        for node, d in ref.items():
            assert abs(dist[node] - d) < 1e-6
        for t in list(ref)[:5]:
            p = reconstruct_path(prev, 0, t)
            if t != 0:
                assert p[0] == 0 and p[-1] == t


def test_floyd_warshall_vs_networkx():
    for seed in range(5):
        n = 20
        adj, G = random_digraph(n, 0.25, seed)
        nodes = list(range(n))
        dist, nxt, idx = floyd_warshall(nodes, adj)
        ref = dict(nx.all_pairs_dijkstra_path_length(G))
        for i in nodes:
            for j in nodes:
                exp = ref.get(i, {}).get(j, math.inf)
                got = dist[idx[i]][idx[j]]
                if math.isinf(exp) or math.isinf(got):
                    assert math.isinf(exp) and math.isinf(got)
                else:
                    assert abs(got - exp) < 1e-6


def test_bfs_dfs_components():
    adj = {0: [(1, 1.0), (2, 1.0)], 1: [(3, 1.0)], 2: [(3, 1.0)], 3: []}
    assert bfs_layers(adj, 0) == {0: 0, 1: 1, 2: 1, 3: 2}
    order = dfs_preorder(adj, 0)
    assert order[0] == 0 and set(order) == {0, 1, 2, 3}
    assert len(connected_components([0, 1, 2, 3], adj)) == 1
    reach = reachable_within(adj, 0, 1.0)
    assert set(reach) == {0, 1, 2}  # node 3 is 2 hops away → beyond budget


def test_prim_vs_networkx():
    rnd = random.Random(2)
    for _ in range(5):
        n = 15
        G = nx.Graph()
        G.add_nodes_from(range(n))
        adj = {i: [] for i in range(n)}

        def link(u, v, w):
            G.add_edge(u, v, weight=w)
            adj[u].append((v, float(w)))
            adj[v].append((u, float(w)))

        for u in range(1, n):  # spanning tree → guaranteed connected
            link(u, rnd.randint(0, u - 1), rnd.randint(1, 20))
        for _ in range(n):  # extra edges
            u, v = rnd.randint(0, n - 1), rnd.randint(0, n - 1)
            if u != v and not G.has_edge(u, v):
                link(u, v, rnd.randint(1, 20))
        _edges, total = prim_mst(list(range(n)), adj)
        ref = sum(d["weight"] for _, _, d in nx.minimum_spanning_edges(G, data=True))
        assert abs(total - ref) < 1e-6


def test_toposort():
    edges = [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4)]
    order = topological_sort([0, 1, 2, 3, 4], edges)
    pos = {n: i for i, n in enumerate(order)}
    for u, v in edges:
        assert pos[u] < pos[v]
    assert topological_sort([0, 1, 2], [(0, 1), (1, 2), (2, 0)]) is None


# ---------------------------------------------------------------- assignment
def test_exact_solvers_match_oracle():
    solvers = [hungarian_assignment, hungarian_munkres, mcmf_assignment,
               branch_and_bound_assignment]
    for seed in range(25):
        for n in (1, 2, 3, 5, 8):
            cost = random_cost(n, seed * 100 + n)
            opt = optimal_cost(cost)
            for solver in solvers:
                assign, total = solver(cost)
                assert sorted(assign) == list(range(n)), (solver.__name__, n, assign)
                assert abs(total - opt) < 1e-6, (solver.__name__, n, total, opt)
                assert abs(sum(cost[i][assign[i]] for i in range(n)) - total) < 1e-6


def test_brute_force_small():
    for seed in range(10):
        for n in (1, 2, 3, 5, 6):
            cost = random_cost(n, seed)
            assign, total = brute_force_assignment(cost)
            assert sorted(assign) == list(range(n))
            assert abs(total - optimal_cost(cost)) < 1e-6


def test_greedy_feasible_and_not_better_than_optimal():
    for seed in range(10):
        n = 6
        cost = random_cost(n, seed)
        assign, total = greedy_assignment(cost)
        assert sorted(assign) == list(range(n))
        assert total >= optimal_cost(cost) - 1e-9


def test_branch_and_bound_reports_nodes():
    cost = random_cost(6, 42)
    stats = {}
    _assign, _total = branch_and_bound_assignment(cost, stats=stats)
    assert stats["nodes"] > 0


# ---------------------------------------------------------------- knapsack
def test_knapsack_vs_bruteforce():
    rnd = random.Random(3)
    for _ in range(40):
        n = rnd.randint(1, 9)
        weights = [rnd.randint(1, 6) for _ in range(n)]
        values = [float(rnd.randint(1, 20)) for _ in range(n)]
        cap = rnd.randint(0, 15)
        best, chosen = knapsack_01(weights, values, cap)
        bf = 0.0
        for mask in range(1 << n):
            w = sum(weights[i] for i in range(n) if mask >> i & 1)
            if w <= cap:
                bf = max(bf, sum(values[i] for i in range(n) if mask >> i & 1))
        assert abs(best - bf) < 1e-6
        assert abs(knapsack_memo(weights, values, cap) - bf) < 1e-6
        assert sum(weights[i] for i in chosen) <= cap
        assert abs(sum(values[i] for i in chosen) - best) < 1e-6


def test_subset_sum():
    s = subset_sum([3, 34, 4, 12, 5, 2], 9)
    assert s is not None and sum([3, 34, 4, 12, 5, 2][i] for i in s) == 9
    assert subset_sum([2, 4, 6], 5) is None


# ---------------------------------------------------------------- sorting
def test_sorts():
    rnd = random.Random(5)
    for _ in range(20):
        a = [rnd.randint(-50, 50) for _ in range(rnd.randint(0, 40))]
        assert heapsort(a) == sorted(a)
        assert merge_sort(a) == sorted(a)
        assert quick_sort(a) == sorted(a)


def test_counting_sort():
    rnd = random.Random(6)
    a = [rnd.randint(0, 5) for _ in range(100)]
    assert counting_sort(a, key=lambda x: x, k_max=5) == sorted(a)
