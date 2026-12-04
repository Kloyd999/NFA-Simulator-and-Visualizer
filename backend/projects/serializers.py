"""DRF serializers for Project CRUD and stateless NFA API endpoints."""

from __future__ import annotations

from rest_framework import serializers

from nfa_engine import MAX_BATCH_INPUTS, MAX_INPUT_LENGTH

from .models import Project
from .services import project_to_nfa_dict


class StatePayloadSerializer(serializers.Serializer):
    name = serializers.CharField(allow_blank=True, trim_whitespace=False)
    x = serializers.FloatField(default=0.0)
    y = serializers.FloatField(default=0.0)
    isInitial = serializers.BooleanField(default=False)
    isAccepting = serializers.BooleanField(default=False)


class TransitionPayloadSerializer(serializers.Serializer):
    source = serializers.CharField(trim_whitespace=False)
    target = serializers.CharField(trim_whitespace=False)
    symbol = serializers.CharField(allow_blank=True, default="", trim_whitespace=False)
    isEpsilon = serializers.BooleanField(default=False)


class NfaPayloadSerializer(serializers.Serializer):
    alphabet = serializers.ListField(
        child=serializers.CharField(allow_blank=True, trim_whitespace=False),
        default=list,
    )
    states = StatePayloadSerializer(many=True, default=list)
    transitions = TransitionPayloadSerializer(many=True, default=list)


class ProjectSummarySerializer(serializers.ModelSerializer):
    stateCount = serializers.IntegerField(source="state_count", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Project
        fields = ["id", "name", "description", "stateCount", "updatedAt"]


class ProjectDetailSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)
    nfa = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = ["id", "name", "description", "createdAt", "updatedAt", "nfa"]

    def get_nfa(self, obj: Project) -> dict:
        return project_to_nfa_dict(obj)


class ProjectCreateOrUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, allow_null=True, default="")
    nfa = NfaPayloadSerializer(required=False)

    def validate_name(self, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise serializers.ValidationError("Language name cannot be blank.")
        if len(stripped) > 100:
            raise serializers.ValidationError("Language name cannot exceed 100 characters.")
        return stripped


class ProjectPatchSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, required=False, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_name(self, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise serializers.ValidationError("Language name cannot be blank.")
        if len(stripped) > 100:
            raise serializers.ValidationError("Language name cannot exceed 100 characters.")
        return stripped


class ValidateRequestSerializer(serializers.Serializer):
    nfa = NfaPayloadSerializer()
    inputs = serializers.ListField(
        child=serializers.CharField(allow_blank=True, trim_whitespace=False),
        required=False,
    )


class TableRequestSerializer(serializers.Serializer):
    nfa = NfaPayloadSerializer()


class StepSimulateRequestSerializer(serializers.Serializer):
    nfa = NfaPayloadSerializer()
    input = serializers.CharField(allow_blank=True, trim_whitespace=False)

    def validate_input(self, value: str) -> str:
        if len(value) > MAX_INPUT_LENGTH:
            raise serializers.ValidationError(
                f"Input string length ({len(value)}) exceeds limit of {MAX_INPUT_LENGTH}."
            )
        return value


class BatchSimulateRequestSerializer(serializers.Serializer):
    nfa = NfaPayloadSerializer()
    inputs = serializers.ListField(
        child=serializers.CharField(allow_blank=True, trim_whitespace=False),
    )

    def validate_inputs(self, value: list[str]) -> list[str]:
        if len(value) > MAX_BATCH_INPUTS:
            raise serializers.ValidationError(
                f"Batch input count ({len(value)}) exceeds limit of {MAX_BATCH_INPUTS}."
            )
        for idx, item in enumerate(value):
            if len(item) > MAX_INPUT_LENGTH:
                raise serializers.ValidationError(
                    f"Input at index {idx} exceeds maximum length of {MAX_INPUT_LENGTH} characters."
                )
        return value
