"""Persistence services converting between Django ORM rows and NFA JSON structures."""

from __future__ import annotations

from typing import Any

from django.db import transaction
from rest_framework import status

from config.exceptions import ApiError
from nfa_engine import validate_nfa
from nfa_engine.validate import NON_STRUCTURAL_ERROR_CODES

from .models import AlphabetSymbol, Project, State, Transition


EMPTY_NFA: dict[str, Any] = {
    "alphabet": [],
    "states": [],
    "transitions": [],
}


def project_to_nfa_dict(project: Project) -> dict[str, Any]:
    """Convert ORM rows for a Project into the API NFA JSON dictionary."""
    alphabet = list(
        project.alphabet_symbols.order_by("symbol", "id").values_list("symbol", flat=True)
    )
    states = [
        {
            "name": st.name,
            "x": st.pos_x,
            "y": st.pos_y,
            "isInitial": st.is_initial,
            "isAccepting": st.is_accepting,
        }
        for st in project.states.order_by("sort_order", "id")
    ]
    transitions = [
        {
            "source": tr.source.name,
            "target": tr.target.name,
            "symbol": "" if tr.is_epsilon else tr.symbol,
            "isEpsilon": tr.is_epsilon,
        }
        for tr in project.transitions.select_related("source", "target").order_by("id")
    ]
    return {
        "alphabet": alphabet,
        "states": states,
        "transitions": transitions,
    }


def ensure_unique_project_name(name: str, exclude_project_id: int | None = None) -> None:
    """Enforce case-insensitive unique project name for guest projects."""
    qs = Project.objects.filter(owner__isnull=True, name__iexact=name)
    if exclude_project_id is not None:
        qs = qs.exclude(pk=exclude_project_id)
    if qs.exists():
        raise ApiError(
            code="DUPLICATE_PROJECT_NAME",
            message=f"A language named '{name}' already exists.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )


def validate_structural_nfa_for_save(nfa_data: dict[str, Any]) -> None:
    """Validate structural integrity of NFA before saving; allow incomplete NFAs."""
    validation = validate_nfa(nfa_data)
    if not validation.structurally_valid:
        structural_errors = [
            e.to_dict()
            for e in validation.errors
            if e.code not in NON_STRUCTURAL_ERROR_CODES
        ]
        raise ApiError(
            code="INVALID_NFA",
            message="The NFA configuration is structurally invalid and cannot be saved.",
            status_code=status.HTTP_400_BAD_REQUEST,
            details=structural_errors,
        )


@transaction.atomic
def create_project_with_nfa(
    *,
    name: str,
    description: str,
    nfa_data: dict[str, Any] | None = None,
) -> Project:
    """Create a Project and optionally populate its NFA atomically."""
    clean_name = name.strip()
    ensure_unique_project_name(clean_name)
    payload = nfa_data if nfa_data is not None else EMPTY_NFA
    validate_structural_nfa_for_save(payload)

    project = Project.objects.create(
        owner=None,
        name=clean_name,
        description=description,
    )
    _replace_project_nfa_rows(project, payload)
    return project


@transaction.atomic
def update_project_with_nfa(
    project: Project,
    *,
    name: str,
    description: str,
    nfa_data: dict[str, Any],
) -> Project:
    """Atomically update project metadata and replace its NFA rows."""
    clean_name = name.strip()
    ensure_unique_project_name(clean_name, exclude_project_id=project.pk)
    validate_structural_nfa_for_save(nfa_data)

    project.name = clean_name
    project.description = description
    project.save(update_fields=["name", "description", "updated_at"])

    _replace_project_nfa_rows(project, nfa_data)
    project.refresh_from_db()
    return project


def _replace_project_nfa_rows(project: Project, nfa_data: dict[str, Any]) -> None:
    """Delete existing NFA rows for project and insert new ones inside an active transaction."""
    Transition.objects.filter(project=project).delete()
    State.objects.filter(project=project).delete()
    AlphabetSymbol.objects.filter(project=project).delete()

    alphabet_objs = [
        AlphabetSymbol(project=project, symbol=sym)
        for sym in nfa_data.get("alphabet", [])
    ]
    if alphabet_objs:
        AlphabetSymbol.objects.bulk_create(alphabet_objs)

    state_objs = [
        State(
            project=project,
            name=st["name"],
            pos_x=float(st.get("x", 0.0)),
            pos_y=float(st.get("y", 0.0)),
            is_initial=bool(st.get("isInitial", False)),
            is_accepting=bool(st.get("isAccepting", False)),
            sort_order=idx,
        )
        for idx, st in enumerate(nfa_data.get("states", []))
    ]
    State.objects.bulk_create(state_objs)
    state_by_name = {
        st.name: st for st in State.objects.filter(project=project)
    }

    transition_objs = [
        Transition(
            project=project,
            source=state_by_name[tr["source"]],
            target=state_by_name[tr["target"]],
            symbol="" if bool(tr.get("isEpsilon", False)) else tr["symbol"],
            is_epsilon=bool(tr.get("isEpsilon", False)),
        )
        for tr in nfa_data.get("transitions", [])
    ]
    if transition_objs:
        Transition.objects.bulk_create(transition_objs)
