"""Pure-Python data models for the ε-NFA computation engine."""

from __future__ import annotations

from dataclasses import dataclass, field


EPSILON_SYMBOL = "ε"
MAX_STATES = 50
MAX_ALPHABET_SYMBOLS = 20
MAX_STATE_NAME_LENGTH = 20
MAX_INPUT_LENGTH = 1000
MAX_BATCH_INPUTS = 500


@dataclass(frozen=True)
class NFA:
    """Formal ε-NFA model M = (Q, Σ, δ, q0, F)."""

    states: tuple[str, ...]
    alphabet: frozenset[str]
    initial: str
    accepting: frozenset[str]
    delta: dict[tuple[str, str], frozenset[str]]
    state_order: dict[str, int] = field(default_factory=dict, repr=False, compare=False)

    def __post_init__(self) -> None:
        if not self.state_order:
            object.__setattr__(
                self,
                "state_order",
                {name: idx for idx, name in enumerate(self.states)},
            )

    def sort_states(self, state_set: set[str] | frozenset[str] | tuple[str, ...] | list[str]) -> list[str]:
        """Sort a collection of state names in creation order."""
        return sorted(set(state_set), key=lambda s: self.state_order.get(s, len(self.states)))


@dataclass(frozen=True)
class ValidationIssue:
    code: str
    message: str
    ref: dict[str, str] | None = None

    def to_dict(self) -> dict[str, object]:
        return {
            "code": self.code,
            "message": self.message,
            "ref": self.ref,
        }


@dataclass(frozen=True)
class InputError:
    index: int
    input: str
    invalid_symbols: list[str]

    def to_dict(self) -> dict[str, object]:
        return {
            "index": self.index,
            "input": self.input,
            "invalidSymbols": list(self.invalid_symbols),
        }


@dataclass(frozen=True)
class ValidationResult:
    valid: bool
    structurally_valid: bool
    errors: list[ValidationIssue]
    warnings: list[ValidationIssue]
    input_errors: list[InputError] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        payload: dict[str, object] = {
            "valid": self.valid,
            "errors": [e.to_dict() for e in self.errors],
            "warnings": [w.to_dict() for w in self.warnings],
        }
        if self.input_errors:
            payload["inputErrors"] = [ie.to_dict() for ie in self.input_errors]
        return payload


@dataclass(frozen=True)
class SymbolTransitionEdge:
    source: str
    target: str
    symbol: str

    def to_dict(self) -> dict[str, str]:
        return {
            "source": self.source,
            "target": self.target,
            "symbol": self.symbol,
        }


@dataclass(frozen=True)
class EpsilonTransitionEdge:
    source: str
    target: str

    def to_dict(self) -> dict[str, str]:
        return {
            "source": self.source,
            "target": self.target,
        }


@dataclass(frozen=True)
class Step:
    index: int
    symbol: str | None
    symbol_position: int | None
    active_before: list[str]
    moved_to: list[str]
    active_after: list[str]
    symbol_transitions: list[SymbolTransitionEdge]
    epsilon_transitions: list[EpsilonTransitionEdge]

    def to_dict(self) -> dict[str, object]:
        return {
            "index": self.index,
            "symbol": self.symbol,
            "symbolPosition": self.symbol_position,
            "activeBefore": list(self.active_before),
            "movedTo": list(self.moved_to),
            "activeAfter": list(self.active_after),
            "symbolTransitions": [t.to_dict() for t in self.symbol_transitions],
            "epsilonTransitions": [e.to_dict() for e in self.epsilon_transitions],
        }


@dataclass(frozen=True)
class Trace:
    input: str
    accepted: bool
    final_states: list[str]
    accepting_states_reached: list[str]
    steps: list[Step]

    @property
    def step_count(self) -> int:
        return len(self.steps)

    def to_dict(self) -> dict[str, object]:
        return {
            "input": self.input,
            "accepted": self.accepted,
            "finalStates": list(self.final_states),
            "acceptingStatesReached": list(self.accepting_states_reached),
            "stepCount": self.step_count,
            "steps": [s.to_dict() for s in self.steps],
        }
