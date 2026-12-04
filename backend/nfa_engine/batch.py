"""Batch simulation processor for evaluating multiple inputs independently."""

from __future__ import annotations

from .models import NFA
from .simulate import FastSimulator
from .validate import validate_input_string


def run_batch(nfa: NFA, inputs: list[str]) -> dict[str, object]:
    """Evaluate each string in `inputs` independently against `nfa`."""
    simulator = FastSimulator(nfa)
    results: list[dict[str, object]] = []
    accepted_count = 0
    rejected_count = 0
    invalid_count = 0

    for idx, text in enumerate(inputs):
        bad = validate_input_string(nfa.alphabet, text)
        if bad:
            invalid_count += 1
            results.append(
                {
                    "index": idx,
                    "input": text,
                    "status": "invalid",
                    "invalidSymbols": bad,
                }
            )
            continue

        accepted, final_states = simulator.run(text, early_exit=True)
        if accepted:
            accepted_count += 1
            status = "accepted"
        else:
            rejected_count += 1
            status = "rejected"

        results.append(
            {
                "index": idx,
                "input": text,
                "status": status,
                "finalStates": final_states,
            }
        )

    return {
        "results": results,
        "summary": {
            "total": len(inputs),
            "accepted": accepted_count,
            "rejected": rejected_count,
            "invalid": invalid_count,
        },
    }
