"""NFA construction from dictionary representations and transition function move()."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from .models import NFA


def nfa_from_dict(nfa_data: dict[str, Any]) -> NFA:
    """Build an immutable NFA instance from a validated API dictionary."""
    raw_states = nfa_data.get("states", [])
    raw_alphabet = nfa_data.get("alphabet", [])
    raw_transitions = nfa_data.get("transitions", [])

    states = tuple(st["name"] for st in raw_states)
    state_order = {name: idx for idx, name in enumerate(states)}
    alphabet = frozenset(raw_alphabet)

    initial = ""
    accepting_list: list[str] = []
    for st in raw_states:
        if st.get("isInitial"):
            initial = st["name"]
        if st.get("isAccepting"):
            accepting_list.append(st["name"])

    delta_sets: dict[tuple[str, str], set[str]] = defaultdict(set)
    for tr in raw_transitions:
        source = tr["source"]
        target = tr["target"]
        is_epsilon = bool(tr.get("isEpsilon", False))
        symbol = "" if is_epsilon else tr["symbol"]
        delta_sets[(source, symbol)].add(target)

    delta = {key: frozenset(targets) for key, targets in delta_sets.items()}
    return NFA(
        states=states,
        alphabet=alphabet,
        initial=initial,
        accepting=frozenset(accepting_list),
        delta=delta,
        state_order=state_order,
    )


def move(
    nfa: NFA,
    states: set[str] | frozenset[str] | list[str] | tuple[str, ...],
    symbol: str,
) -> tuple[list[str], list[tuple[str, str, str]]]:
    """Compute the set of states reachable from `states` on `symbol`.

    Returns:
        (sorted_target_states, used_transitions)
        where each item in used_transitions is (source, target, symbol).
    """
    if symbol == "":
        raise ValueError("move() expects an alphabet symbol, not epsilon ('').")

    ordered_sources = nfa.sort_states(states)
    result_set: set[str] = set()
    used: list[tuple[str, str, str]] = []

    for src in ordered_sources:
        targets = nfa.sort_states(nfa.delta.get((src, symbol), ()))
        for tgt in targets:
            result_set.add(tgt)
            used.append((src, tgt, symbol))

    return nfa.sort_states(result_set), used
