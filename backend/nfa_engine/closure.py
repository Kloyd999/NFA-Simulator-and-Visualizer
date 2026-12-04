"""Cycle-safe epsilon-closure algorithm."""

from __future__ import annotations

from collections import deque

from .models import NFA


def epsilon_closure(
    nfa: NFA,
    states: set[str] | frozenset[str] | list[str] | tuple[str, ...],
) -> tuple[list[str], list[tuple[str, str]]]:
    """Compute ε-closure(states) safely even in the presence of ε-cycles.

    Returns:
        (closure_states_sorted, traversed_epsilon_edges)
        where each edge in traversed_epsilon_edges is (source, target).
    """
    ordered_initial = nfa.sort_states(states)
    closure: set[str] = set(ordered_initial)
    queue: deque[str] = deque(ordered_initial)
    traversed: list[tuple[str, str]] = []

    while queue:
        src = queue.popleft()
        targets = nfa.sort_states(nfa.delta.get((src, ""), ()))
        for tgt in targets:
            traversed.append((src, tgt))
            if tgt not in closure:
                closure.add(tgt)
                queue.append(tgt)

    return nfa.sort_states(closure), traversed
