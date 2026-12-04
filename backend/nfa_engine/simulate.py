"""NFA simulation and acceptance evaluation."""

from __future__ import annotations

from .closure import epsilon_closure
from .models import NFA


class FastSimulator:
    """Bitmask-accelerated simulator preserving exact ε-NFA set semantics.

    Uses the identity ε-closure(move(S, a)) = union_{q in S} ε-closure(δ(q, a)).
    """

    def __init__(self, nfa: NFA) -> None:
        self.nfa = nfa
        self.n_states = len(nfa.states)
        state_idx = nfa.state_order

        self.initial_mask = 0
        if nfa.initial in state_idx:
            start_closure, _ = epsilon_closure(nfa, [nfa.initial])
            for st in start_closure:
                self.initial_mask |= 1 << state_idx[st]

        self.accepting_mask = 0
        for st in nfa.accepting:
            if st in state_idx:
                self.accepting_mask |= 1 << state_idx[st]

        # Precompute ε-closure bitmask per state index
        eps_masks: list[int] = [0] * self.n_states
        for i, st in enumerate(nfa.states):
            cl, _ = epsilon_closure(nfa, [st])
            mask = 0
            for t in cl:
                mask |= 1 << state_idx[t]
            eps_masks[i] = mask

        # Precompute combined move + ε-closure bitmask per (symbol, state_index)
        self.step_masks: dict[str, list[int]] = {}
        for sym in nfa.alphabet:
            sym_table = [0] * self.n_states
            for i, st in enumerate(nfa.states):
                targets = nfa.delta.get((st, sym), ())
                combined = 0
                for tgt in targets:
                    combined |= eps_masks[state_idx[tgt]]
                sym_table[i] = combined
            self.step_masks[sym] = sym_table

    def run(self, input_str: str, *, early_exit: bool = False) -> tuple[bool, list[str]]:
        active_mask = self.initial_mask
        step_masks = self.step_masks

        for ch in input_str:
            if early_exit and active_mask == 0:
                break
            sym_table = step_masks.get(ch)
            if sym_table is None:
                active_mask = 0
                if early_exit:
                    break
                continue

            next_mask = 0
            m = active_mask
            while m:
                lsb = m & -m
                next_mask |= sym_table[lsb.bit_length() - 1]
                m ^= lsb
            active_mask = next_mask

        accepted = bool(active_mask & self.accepting_mask)
        final_states = [
            self.nfa.states[i]
            for i in range(self.n_states)
            if active_mask & (1 << i)
        ]
        return accepted, final_states


def simulate(nfa: NFA, input_str: str, *, early_exit: bool = False) -> tuple[bool, list[str]]:
    """Run input_str on nfa and return (accepted, sorted_final_states)."""
    return FastSimulator(nfa).run(input_str, early_exit=early_exit)
