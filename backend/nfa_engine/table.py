"""Transition table generator."""

from __future__ import annotations

from .models import EPSILON_SYMBOL, NFA


def build_table(nfa: NFA) -> dict[str, object]:
    """Build transition table columns and rows in stable state-creation order."""
    sorted_alphabet = sorted(nfa.alphabet)
    columns = [*sorted_alphabet, EPSILON_SYMBOL]
    rows: list[dict[str, object]] = []

    for state in nfa.states:
        is_initial = state == nfa.initial
        is_accepting = state in nfa.accepting
        prefix = f"{'→' if is_initial else ''}{'*' if is_accepting else ''}"
        cells: dict[str, list[str]] = {}
        for col in columns:
            lookup_sym = "" if col == EPSILON_SYMBOL else col
            targets = nfa.delta.get((state, lookup_sym), frozenset())
            cells[col] = nfa.sort_states(targets)

        rows.append(
            {
                "state": state,
                "label": f"{prefix}{state}",
                "isInitial": is_initial,
                "isAccepting": is_accepting,
                "cells": cells,
            }
        )

    return {
        "columns": columns,
        "rows": rows,
    }
