"""ORM models for NFA projects, states, alphabet symbols, and transitions."""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q


class Project(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="nfa_projects",
    )
    name = models.CharField(max_length=100)
    description = models.TextField(null=True, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def __str__(self) -> str:
        return self.name


class State(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="states",
    )
    name = models.CharField(max_length=20)
    pos_x = models.FloatField(default=0.0)
    pos_y = models.FloatField(default=0.0)
    is_initial = models.BooleanField(default=False)
    is_accepting = models.BooleanField(default=False)
    sort_order = models.IntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["project", "name"],
                name="uq_state_project_name",
            )
        ]

    def __str__(self) -> str:
        return f"{self.project_id}:{self.name}"


class AlphabetSymbol(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="alphabet_symbols",
    )
    symbol = models.CharField(max_length=1)

    class Meta:
        ordering = ["symbol", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["project", "symbol"],
                name="uq_alphabet_project_symbol",
            )
        ]

    def __str__(self) -> str:
        return f"{self.project_id}:{self.symbol}"


class Transition(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="transitions",
    )
    source = models.ForeignKey(
        State,
        on_delete=models.CASCADE,
        related_name="outgoing_transitions",
    )
    target = models.ForeignKey(
        State,
        on_delete=models.CASCADE,
        related_name="incoming_transitions",
    )
    symbol = models.CharField(max_length=1, blank=True, default="")
    is_epsilon = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["source", "target", "symbol", "is_epsilon"],
                name="uq_transition_edge",
            ),
            models.CheckConstraint(
                condition=(
                    Q(is_epsilon=True, symbol="")
                    | (Q(is_epsilon=False) & ~Q(symbol=""))
                ),
                name="chk_transition_epsilon_symbol",
            ),
        ]

    def __str__(self) -> str:
        label = "ε" if self.is_epsilon else self.symbol
        return f"{self.source.name} -({label})-> {self.target.name}"
