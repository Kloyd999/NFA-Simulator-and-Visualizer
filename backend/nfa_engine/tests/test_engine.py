"""Pure-Python unit tests for nfa_engine (runs without Django or database).

Covers Reference NFAs N1-N8, Engine Test Cases E01-E27, Batch Test Cases B01-B04,
and NFR-P1 / NFR-P2 performance targets.
"""

from __future__ import annotations

import sys
import time

import pytest

from nfa_engine import (
    build_table,
    build_trace,
    epsilon_closure,
    nfa_from_dict,
    run_batch,
    simulate,
    validate_input_string,
    validate_nfa,
)


def make_nfa_dict(
    alphabet: list[str],
    states: list[tuple[str, bool, bool]],
    transitions: list[tuple[str, str, str, bool]],
) -> dict:
    return {
        "alphabet": alphabet,
        "states": [
            {"name": name, "x": idx * 100, "y": 100, "isInitial": init, "isAccepting": acc}
            for idx, (name, init, acc) in enumerate(states)
        ],
        "transitions": [
            {"source": s, "target": t, "symbol": sym, "isEpsilon": eps}
            for (s, t, sym, eps) in transitions
        ],
    }


N1_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, False), ("q1", False, True)],
    [("q0", "q1", "a", False)],
)

N2_DICT = make_nfa_dict(
    ["0", "1"],
    [("q0", True, False), ("q1", False, False), ("q2", False, True)],
    [
        ("q0", "q0", "0", False),
        ("q0", "q1", "0", False),
        ("q0", "q0", "1", False),
        ("q1", "q2", "1", False),
    ],
)

N3_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, False), ("q1", False, False), ("q2", False, True)],
    [("q0", "q1", "", True), ("q1", "q2", "a", False)],
)

N4_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, False), ("q1", False, False), ("q2", False, True)],
    [("q0", "q1", "", True), ("q1", "q0", "", True), ("q1", "q2", "a", False)],
)

N5_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, False), ("q1", False, True), ("q2", False, True)],
    [("q0", "q1", "a", False), ("q0", "q2", "b", False)],
)

N6_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, True)],
    [],
)

N7_DICT = make_nfa_dict(
    ["a", "b"],
    [("q0", True, False), ("q1", False, True)],
    [("q0", "q0", "", True), ("q0", "q1", "", True)],
)

N8_DICT = make_nfa_dict(
    ["0", "1"],
    [("q0", True, False), ("q1", False, False), ("q2", False, True)],
    [
        ("q0", "q0", "0", False),
        ("q0", "q1", "1", False),
        ("q1", "q2", "0", False),
        ("q1", "q0", "1", False),
        ("q1", "q2", "", True),
        ("q2", "q2", "0", False),
    ],
)


def test_no_django_dependency():
    assert "django" not in sys.modules


@pytest.mark.parametrize(
    "nfa_dict,input_str,expected_accepted,expected_final",
    [
        # E01 - E03 (N1)
        (N1_DICT, "a", True, ["q1"]),
        (N1_DICT, "aa", False, []),
        (N1_DICT, "b", False, []),
        # E04 - E06 (N2)
        (N2_DICT, "01", True, ["q0", "q2"]),
        (N2_DICT, "001", True, ["q0", "q2"]),
        (N2_DICT, "10", False, ["q0", "q1"]),
        # E07 - E08 (N3)
        (N3_DICT, "", False, ["q0", "q1"]),
        (N3_DICT, "a", True, ["q2"]),
        # E09 - E10 (N4)
        (N4_DICT, "", False, ["q0", "q1"]),
        (N4_DICT, "a", True, ["q2"]),
        # E11 - E13 (N5)
        (N5_DICT, "a", True, ["q1"]),
        (N5_DICT, "b", True, ["q2"]),
        (N5_DICT, "ab", False, []),
        # E14 (N6)
        (N6_DICT, "", True, ["q0"]),
        # E15 (N7)
        (N7_DICT, "", True, ["q0", "q1"]),
        # E16 - E18 (N8)
        (N8_DICT, "10", True, ["q2"]),
        (N8_DICT, "11", False, ["q0"]),
        (N8_DICT, "", False, ["q0"]),
    ],
)
def test_engine_simulation_cases(nfa_dict, input_str, expected_accepted, expected_final):
    val = validate_nfa(nfa_dict, [input_str])
    assert val.valid is True
    assert val.input_errors == []

    nfa = nfa_from_dict(nfa_dict)
    accepted, final_states = simulate(nfa, input_str)
    assert accepted is expected_accepted
    assert final_states == expected_final

    # E25 & E26: trace properties
    trace = build_trace(nfa, input_str)
    assert len(trace.steps) == len(input_str) + 1
    assert trace.accepted == accepted
    assert trace.final_states == final_states


def test_e02_intermediate_accepting_not_final():
    """E02 / FR-S09: passing through accepting state q1 does not accept 'aa'."""
    nfa = nfa_from_dict(N1_DICT)
    trace = build_trace(nfa, "aa")
    assert trace.steps[1].active_after == ["q1"]
    assert trace.steps[2].active_after == []
    assert trace.accepted is False


def test_e19_e20_invalid_input_symbols():
    nfa = nfa_from_dict(N1_DICT)
    assert validate_input_string(nfa.alphabet, "c") == ["c"]
    assert validate_input_string(nfa.alphabet, "ε") == ["ε"]
    val = validate_nfa(N1_DICT, ["c", "ε"])
    assert len(val.input_errors) == 2
    assert val.input_errors[0].invalid_symbols == ["c"]
    assert val.input_errors[1].invalid_symbols == ["ε"]


def test_e21_no_initial_state():
    bad = make_nfa_dict(["a"], [("q0", False, True)], [])
    val = validate_nfa(bad)
    assert val.valid is False
    assert any(e.code == "NO_INITIAL_STATE" for e in val.errors)


def test_e22_unknown_target_state():
    bad = make_nfa_dict(["a"], [("q0", True, False)], [("q0", "q99", "a", False)])
    val = validate_nfa(bad)
    assert val.valid is False
    assert any(e.code == "UNKNOWN_TARGET_STATE" for e in val.errors)


def test_e23_epsilon_closure_cycles_and_self_loops():
    n4 = nfa_from_dict(N4_DICT)
    closure4, _ = epsilon_closure(n4, {"q0"})
    assert closure4 == ["q0", "q1"]
    assert len(closure4) == len(set(closure4))

    n7 = nfa_from_dict(N7_DICT)
    closure7, _ = epsilon_closure(n7, {"q0"})
    assert closure7 == ["q0", "q1"]
    assert len(closure7) == len(set(closure7))


def test_e24_n8_trace_matches_worked_example():
    n8 = nfa_from_dict(N8_DICT)
    trace = build_trace(n8, "10")
    assert len(trace.steps) == 3

    s0, s1, s2 = trace.steps
    assert s0.active_before == []
    assert s0.moved_to == ["q0"]
    assert s0.active_after == ["q0"]
    assert s0.symbol_transitions == []
    assert s0.epsilon_transitions == []

    assert s1.symbol == "1"
    assert s1.symbol_position == 0
    assert s1.active_before == ["q0"]
    assert s1.moved_to == ["q1"]
    assert s1.active_after == ["q1", "q2"]
    assert [e.to_dict() for e in s1.symbol_transitions] == [
        {"source": "q0", "target": "q1", "symbol": "1"}
    ]
    assert [e.to_dict() for e in s1.epsilon_transitions] == [
        {"source": "q1", "target": "q2"}
    ]

    assert s2.symbol == "0"
    assert s2.symbol_position == 1
    assert s2.active_before == ["q1", "q2"]
    assert s2.moved_to == ["q2"]
    assert s2.active_after == ["q2"]
    assert [e.to_dict() for e in s2.symbol_transitions] == [
        {"source": "q1", "target": "q2", "symbol": "0"},
        {"source": "q2", "target": "q2", "symbol": "0"},
    ]
    assert s2.epsilon_transitions == []
    assert trace.accepted is True


def test_e27_table_n8():
    n8 = nfa_from_dict(N8_DICT)
    table = build_table(n8)
    assert table == {
        "columns": ["0", "1", "ε"],
        "rows": [
            {
                "state": "q0",
                "label": "→q0",
                "isInitial": True,
                "isAccepting": False,
                "cells": {"0": ["q0"], "1": ["q1"], "ε": []},
            },
            {
                "state": "q1",
                "label": "q1",
                "isInitial": False,
                "isAccepting": False,
                "cells": {"0": ["q2"], "1": ["q0"], "ε": ["q2"]},
            },
            {
                "state": "q2",
                "label": "*q2",
                "isInitial": False,
                "isAccepting": True,
                "cells": {"0": ["q2"], "1": [], "ε": []},
            },
        ],
    }


def test_b01_b02_b03_batch_simulation():
    n2 = nfa_from_dict(N2_DICT)

    # B01
    res1 = run_batch(n2, ["01", "10", "001", "", "0", "11"])
    statuses1 = [r["status"] for r in res1["results"]]
    assert statuses1 == ["accepted", "rejected", "accepted", "rejected", "rejected", "rejected"]
    assert res1["summary"] == {"total": 6, "accepted": 2, "rejected": 4, "invalid": 0}

    # B02
    res2 = run_batch(n2, ["01", "02", "10"])
    assert res2["results"][0]["status"] == "accepted"
    assert res2["results"][1] == {
        "index": 1,
        "input": "02",
        "status": "invalid",
        "invalidSymbols": ["2"],
    }
    assert res2["results"][2]["status"] == "rejected"

    # B03
    r_fwd = run_batch(n2, ["01", "10"])["results"]
    r_rev = run_batch(n2, ["10", "01"])["results"]
    assert r_fwd[0]["status"] == r_rev[1]["status"]
    assert r_fwd[1]["status"] == r_rev[0]["status"]


def test_validation_warnings_and_structural_errors():
    # Warning: no accepting state, unreachable state
    d = make_nfa_dict(
        ["0"],
        [("q0", True, False), ("q1", False, False)],
        [("q0", "q0", "0", False)],
    )
    val = validate_nfa(d)
    assert val.valid is True
    warning_codes = {w.code for w in val.warnings}
    assert "NO_ACCEPTING_STATE" in warning_codes
    assert "UNREACHABLE_STATE" in warning_codes

    # Epsilon in alphabet blocked
    d_eps = make_nfa_dict(["ε"], [("q0", True, True)], [])
    val_eps = validate_nfa(d_eps)
    assert val_eps.valid is False
    assert any(e.code == "EPSILON_IN_ALPHABET" for e in val_eps.errors)


def test_performance_nfr_p1_and_b04():
    """NFR-P1 (1000-char string on 50 states < 1s) & B04 (500 x 1000-char inputs on 50 states < 2s)."""
    states = [(f"q{i}", i == 0, i == 49) for i in range(50)]
    transitions = [(f"q{i}", f"q{(i + 1) % 50}", "a", False) for i in range(50)]
    transitions.append(("q0", "q0", "b", False))
    transitions.append(("q0", "q1", "", True))
    nfa = nfa_from_dict(make_nfa_dict(["a", "b"], states, transitions))
    long_input = "a" * 1000

    t0 = time.perf_counter()
    trace = build_trace(nfa, long_input)
    t1 = time.perf_counter()
    assert len(trace.steps) == 1001
    assert (t1 - t0) < 1.0

    batch_inputs = [long_input for _ in range(500)]
    t2 = time.perf_counter()
    batch_res = run_batch(nfa, batch_inputs)
    t3 = time.perf_counter()
    assert batch_res["summary"]["total"] == 500
    assert (t3 - t2) < 2.0
