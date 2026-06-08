"""Array-backed binary min-heap — hand-implemented (deliberately *not* ``heapq``).

Serves as the priority queue for Dijkstra and Prim (DAA Unit IV, greedy) and as a
standalone data structure (Unit III). Stores ``(key, item)`` pairs; :meth:`pop`
returns the pair with the smallest key in O(log n).
"""
from __future__ import annotations

from typing import Any


class BinaryHeap:
    def __init__(self) -> None:
        self._a: list[tuple[float, Any]] = []

    def __len__(self) -> int:
        return len(self._a)

    def push(self, key: float, item: Any) -> None:
        a = self._a
        a.append((key, item))
        i = len(a) - 1
        while i > 0:  # sift up
            parent = (i - 1) >> 1
            if a[parent][0] <= a[i][0]:
                break
            a[parent], a[i] = a[i], a[parent]
            i = parent

    def pop(self) -> tuple[float, Any]:
        a = self._a
        top = a[0]
        last = a.pop()
        if a:
            a[0] = last
            i, n = 0, len(a)
            while True:  # sift down
                left, right, smallest = 2 * i + 1, 2 * i + 2, i
                if left < n and a[left][0] < a[smallest][0]:
                    smallest = left
                if right < n and a[right][0] < a[smallest][0]:
                    smallest = right
                if smallest == i:
                    break
                a[i], a[smallest] = a[smallest], a[i]
                i = smallest
        return top

    def peek(self) -> tuple[float, Any]:
        return self._a[0]
