"""Validation routines for NFA structures and input strings."""

from __future__ import annotations

from collections import deque
from typing import Any

from .models import (
    EPSILON_SYMBOL,
    MAX_ALPHABET_SYMBOLS,
    MAX_INPUT_LENGTH,
    MAX_STATE_NAME_LENGTH,
    MAX_STATES,
    InputError,
    NFA,
    ValidationIssue,
    ValidationResult,
)


NON_STRUCTURAL_ERROR_CODES = frozenset({"NO_INITIAL_STATE"})


def validate_input_string(alphabet: set[str] | frozenset[str], input_str: str) -> list[str]:
    """Return offending symbols in input_str that are not in alphabet (in order of appearance)."""
    seen: set[str] = set()
    invalid: list[str] = []
    for ch in input_str:
        if ch not in alphabet and ch not in seen:
            seen.add(ch)
            invalid.append(ch)
    return invalid


def validate_nfa(nfa_data: dict[str, Any], inputs: list[str] | None = None) -> ValidationResult:
    """Validate an NFA dict and optional input strings.

    Returns both blocking errors and non-blocking warnings.
    """
    errors: list[ValidationIssue] = []
    warnings: list[ValidationIssue] = []

    raw_alphabet = nfa_data.get("alphabet", [])
    raw_states = nfa_data.get("states", [])
    raw_transitions = nfa_data.get("transitions", [])

    if not isinstance(raw_alphabet, list):
        errors.append(ValidationIssue("INVALID_ALPHABET", "Alphabet must be a list of symbols."))
        raw_alphabet = []
    if not isinstance(raw_states, list):
        errors.append(ValidationIssue("INVALID_STATES", "States must be a list."))
        raw_states = []
    if not isinstance(raw_transitions, list):
        errors.append(ValidationIssue("INVALID_TRANSITIONS", "Transitions must be a list."))
        raw_transitions = []

    # 1. Alphabet validation
    valid_alphabet: set[str] = set()
    seen_alphabet: set[str] = set()
    if len(raw_alphabet) > MAX_ALPHABET_SYMBOLS:
        errors.append(
            ValidationIssue(
                "TOO_MANY_ALPHABET_SYMBOLS",
                f"Alphabet cannot exceed {MAX_ALPHABET_SYMBOLS} symbols.",
            )
        )

    for sym in raw_alphabet:
        if not isinstance(sym, str):
            errors.append(
                ValidationIssue(
                    "INVALID_SYMBOL_LENGTH",
                    "Alphabet symbols must be single-character strings.",
                )
            )
            continue
        if sym == EPSILON_SYMBOL:
            errors.append(
                ValidationIssue(
                    "EPSILON_IN_ALPHABET",
                    "Epsilon (ε) cannot be added as an alphabet symbol.",
                    {"symbol": sym},
                )
            )
            continue
        if len(sym) != 1:
            errors.append(
                ValidationIssue(
                    "INVALID_SYMBOL_LENGTH",
                    f"Symbol '{sym}' must be exactly one character.",
                    {"symbol": sym},
                )
            )
            continue
        if sym in seen_alphabet:
            errors.append(
                ValidationIssue(
                    "DUPLICATE_ALPHABET_SYMBOL",
                    f"Duplicate alphabet symbol '{sym}'.",
                    {"symbol": sym},
                )
            )
            continue
        seen_alphabet.add(sym)
        valid_alphabet.add(sym)

    if len(valid_alphabet) == 0:
        warnings.append(
            ValidationIssue(
                "EMPTY_ALPHABET",
                "The alphabet is empty; only ε-transitions or empty strings can be processed.",
            )
        )

    # 2. State validation
    if len(raw_states) > MAX_STATES:
        errors.append(
            ValidationIssue(
                "TOO_MANY_STATES",
                f"An NFA cannot have more than {MAX_STATES} states.",
            )
        )

    state_names: list[str] = []
    seen_states: set[str] = set()
    initial_states: list[str] = []
    accepting_states: list[str] = []

    for idx, st in enumerate(raw_states):
        if not isinstance(st, dict):
            errors.append(ValidationIssue("INVALID_STATE", f"State at index {idx} must be an object."))
            continue
        raw_name = st.get("name", "")
        name = raw_name.strip() if isinstance(raw_name, str) else ""
        if not name:
            errors.append(
                ValidationIssue(
                    "EMPTY_STATE_NAME",
                    "State name cannot be empty.",
                )
            )
            continue
        if raw_name != name:
            # Keep exact name check consistent with trimmed requirement
            name = raw_name
        if len(name) > MAX_STATE_NAME_LENGTH:
            errors.append(
                ValidationIssue(
                    "STATE_NAME_TOO_LONG",
                    f"State name '{name}' exceeds {MAX_STATE_NAME_LENGTH} characters.",
                    {"state": name},
                )
            )
        if name in seen_states:
            errors.append(
                ValidationIssue(
                    "DUPLICATE_STATE_NAME",
                    f"Duplicate state name '{name}'.",
                    {"state": name},
                )
            )
            continue
        seen_states.add(name)
        state_names.append(name)

        if bool(st.get("isInitial", False)):
            initial_states.append(name)
        if bool(st.get("isAccepting", False)):
            accepting_states.append(name)

    if len(initial_states) == 0:
        errors.append(
            ValidationIssue(
                "NO_INITIAL_STATE",
                "The NFA has no initial state.",
            )
        )
    elif len(initial_states) > 1:
        errors.append(
            ValidationIssue(
                "MULTIPLE_INITIAL_STATES",
                f"Only one initial state is allowed, found: {', '.join(initial_states)}.",
                {"state": initial_states[1]},
            )
        )

    if len(state_names) > 0 and len(accepting_states) == 0:
        warnings.append(
            ValidationIssue(
                "NO_ACCEPTING_STATE",
                "The NFA has no accepting states; every input string will be rejected.",
            )
        )

    # 3. Transition validation
    adj: dict[str, list[str]] = {name: [] for name in state_names}
    seen_transitions: set[tuple[str, str, str, bool]] = set()

    for idx, tr in enumerate(raw_transitions):
        if not isinstance(tr, dict):
            errors.append(
                ValidationIssue("INVALID_TRANSITION", f"Transition at index {idx} must be an object.")
            )
            continue

        source = tr.get("source")
        target = tr.get("target")
        symbol = tr.get("symbol", "")
        is_epsilon = bool(tr.get("isEpsilon", False))

        source_ok = isinstance(source, str) and source in seen_states
        target_ok = isinstance(target, str) and target in seen_states

        if not source_ok:
            errors.append(
                ValidationIssue(
                    "UNKNOWN_SOURCE_STATE",
                    f"Transition source state '{source}' does not exist.",
                    {"state": str(source)} if source is not None else None,
                )
            )
        if not target_ok:
            errors.append(
                ValidationIssue(
                    "UNKNOWN_TARGET_STATE",
                    f"Transition target state '{target}' does not exist.",
                    {"state": str(target)} if target is not None else None,
                )
            )

        if is_epsilon:
            if symbol != "":
                errors.append(
                    ValidationIssue(
                        "INVALID_EPSILON_TRANSITION",
                        "An ε-transition must have an empty symbol string.",
                    )
                )
            normalized_symbol = ""
        else:
            if not isinstance(symbol, str) or len(symbol) != 1:
                errors.append(
                    ValidationIssue(
                        "INVALID_SYMBOL_LENGTH",
                        f"Transition symbol '{symbol}' must be a single character.",
                        {"symbol": str(symbol)} if symbol is not None else None,
                    )
                )
                normalized_symbol = str(symbol) if symbol is not None else ""
            elif symbol == EPSILON_SYMBOL:
                errors.append(
                    ValidationIssue(
                        "SYMBOL_NOT_IN_ALPHABET",
                        "Use isEpsilon=true for ε-transitions instead of literal 'ε'.",
                        {"symbol": symbol},
                    )
                )
                normalized_symbol = symbol
            elif symbol not in valid_alphabet:
                errors.append(
                    ValidationIssue(
                        "SYMBOL_NOT_IN_ALPHABET",
                        f"Transition symbol '{symbol}' is not in the defined alphabet.",
                        {"symbol": symbol},
                    )
                )
                normalized_symbol = symbol
            else:
                normalized_symbol = symbol

        if source_ok and target_ok:
            key = (source, target, normalized_symbol, is_epsilon)
            if key in seen_transitions:
                label = EPSILON_SYMBOL if is_epsilon else normalized_symbol
                errors.append(
                    ValidationIssue(
                        "DUPLICATE_TRANSITION",
                        f"Duplicate transition ({source}, {label}) -> {target}.",
                        {"state": source},
                    )
                )
            else:
                seen_transitions.add(key)
                adj[source].append(target)

    # 4. Unreachable state warnings (when a single initial state exists)
    if len(initial_states) == 1:
        start = initial_states[0]
        visited: set[str] = {start}
        queue: deque[str] = deque([start])
        while queue:
            curr = queue.popleft()
            for nxt in adj.get(curr, ()):
                if nxt not in visited:
                    visited.add(nxt)
                    queue.append(nxt)
        for name in state_names:
            if name not in visited:
                warnings.append(
                    ValidationIssue(
                        "UNREACHABLE_STATE",
                        f"State {name} cannot be reached from the initial state.",
                        {"state": name},
                    )
                )

    # 5. Optional input string checks
    input_errors: list[InputError] = []
    if inputs is not None:
        for idx, text in enumerate(inputs):
            if not isinstance(text, str):
                input_errors.append(InputError(idx, str(text), ["<non-string>"]))
                continue
            if len(text) > MAX_INPUT_LENGTH:
                input_errors.append(
                    InputError(idx, text[:50] + "...", [f"length>{MAX_INPUT_LENGTH}"])
                )
                continue
            bad = validate_input_string(valid_alphabet, text)
            if bad:
                input_errors.append(InputError(idx, text, bad))

    structural_errors = [e for e in errors if e.code not in NON_STRUCTURAL_ERROR_CODES]
    return ValidationResult(
        valid=len(errors) == 0,
        structurally_valid=len(structural_errors) == 0,
        errors=errors,
        warnings=warnings,
        input_errors=input_errors,
    )


def validate_nfa_for_simulation(nfa: NFA) -> list[ValidationIssue]:
    """Quick sanity check on an already-constructed NFA object."""
    issues: list[ValidationIssue] = []
    if not nfa.initial or nfa.initial not in nfa.state_order:
        issues.append(ValidationIssue("NO_INITIAL_STATE", "The NFA has no initial state."))
    return issues
