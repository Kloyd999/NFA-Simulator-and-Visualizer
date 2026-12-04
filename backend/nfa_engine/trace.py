"""Step-by-step trace generator for NFA simulation."""

from __future__ import annotations

from .closure import epsilon_closure
from .models import (
    NFA,
    EpsilonTransitionEdge,
    Step,
    SymbolTransitionEdge,
    Trace,
)
from .nfa import move


def build_trace(nfa: NFA, input_str: str) -> Trace:
    """Produce a complete step-by-step simulation trace for input_str."""
    initial_set = [nfa.initial]
    active_after_0, eps_0 = epsilon_closure(nfa, initial_set)

    steps: list[Step] = [
        Step(
            index=0,
            symbol=None,
            symbol_position=None,
            active_before=[],
            moved_to=initial_set,
            active_after=active_after_0,
            symbol_transitions=[],
            epsilon_transitions=[EpsilonTransitionEdge(s, t) for s, t in eps_0],
        )
    ]

    current_active = active_after_0
    for idx, ch in enumerate(input_str):
        moved, used = move(nfa, current_active, ch)
        active_next, eps_next = epsilon_closure(nfa, moved)
        steps.append(
            Step(
                index=idx + 1,
                symbol=ch,
                symbol_position=idx,
                active_before=list(current_active),
                moved_to=moved,
                active_after=active_next,
                symbol_transitions=[SymbolTransitionEdge(s, t, sym) for s, t, sym in used],
                epsilon_transitions=[EpsilonTransitionEdge(s, t) for s, t in eps_next],
            )
        )
        current_active = active_next

    accepting_reached = [st for st in current_active if st in nfa.accepting]
    accepted = len(accepting_reached) > 0
    return Trace(
        input=input_str,
        accepted=accepted,
        final_states=list(current_active),
        accepting_states_reached=accepting_reached,
        steps=steps,
    )
