"""Sorting — heapsort (Unit III), counting sort (Unit III), merge & quick (Unit II).

``counting_sort`` buckets calls into the six MPDS levels in O(n). ``heapsort`` orders
the triage pipeline in-place. ``merge_sort`` / ``quick_sort`` are the divide-and-conquer
pair analysed (with the master theorem) in the report.
"""
from __future__ import annotations

from typing import Callable, Optional

from algorithms.trace import Tracer

Key = Callable


def heapsort(a, key: Optional[Key] = None, tracer: Optional[Tracer] = None):
    """In-place-style max-heap sort → ascending order."""
    arr = list(a)
    n = len(arr)
    k = key or (lambda x: x)

    def sift(lo, hi):
        root = lo
        while True:
            child = 2 * root + 1
            if child > hi:
                break
            if child + 1 <= hi and k(arr[child]) < k(arr[child + 1]):
                child += 1
            if k(arr[root]) < k(arr[child]):
                arr[root], arr[child] = arr[child], arr[root]
                root = child
            else:
                break

    for start in range(n // 2 - 1, -1, -1):
        sift(start, n - 1)
    for end in range(n - 1, 0, -1):
        arr[0], arr[end] = arr[end], arr[0]
        if tracer:
            tracer.emit("extract", value=k(arr[end]))
        sift(0, end - 1)
    return arr


def counting_sort(a, key: Key, k_max: int, tracer: Optional[Tracer] = None):
    """Stable O(n + k) bucket sort over integer keys in [0, k_max]."""
    buckets: list[list] = [[] for _ in range(k_max + 1)]
    for x in a:
        buckets[key(x)].append(x)
    if tracer:
        tracer.emit("buckets", sizes=[len(b) for b in buckets])
    out: list = []
    for b in buckets:
        out.extend(b)
    return out


def merge_sort(a, key: Optional[Key] = None):
    k = key or (lambda x: x)
    if len(a) <= 1:
        return list(a)
    mid = len(a) // 2
    left = merge_sort(a[:mid], key)
    right = merge_sort(a[mid:], key)
    out = []
    i = j = 0
    while i < len(left) and j < len(right):
        if k(left[i]) <= k(right[j]):
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    out.extend(left[i:])
    out.extend(right[j:])
    return out


def quick_sort(a, key: Optional[Key] = None):
    k = key or (lambda x: x)
    arr = list(a)

    def qs(lo, hi):
        if lo >= hi:
            return
        pivot = k(arr[(lo + hi) // 2])
        i, j = lo, hi
        while i <= j:
            while k(arr[i]) < pivot:
                i += 1
            while k(arr[j]) > pivot:
                j -= 1
            if i <= j:
                arr[i], arr[j] = arr[j], arr[i]
                i += 1
                j -= 1
        qs(lo, j)
        qs(i, hi)

    qs(0, len(arr) - 1)
    return arr
