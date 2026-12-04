"""Thin DRF views delegating NFA math to nfa_engine and persistence to services."""

from __future__ import annotations

from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from config.exceptions import ApiError
from nfa_engine import (
    build_table,
    build_trace,
    nfa_from_dict,
    run_batch,
    validate_input_string,
    validate_nfa,
)
from nfa_engine.validate import NON_STRUCTURAL_ERROR_CODES

from .models import Project
from .serializers import (
    BatchSimulateRequestSerializer,
    ProjectCreateOrUpdateSerializer,
    ProjectDetailSerializer,
    ProjectPatchSerializer,
    ProjectSummarySerializer,
    StepSimulateRequestSerializer,
    TableRequestSerializer,
    ValidateRequestSerializer,
)
from .services import (
    EMPTY_NFA,
    create_project_with_nfa,
    ensure_unique_project_name,
    update_project_with_nfa,
)


class ProjectListCreateView(APIView):
    def get(self, request: Request) -> Response:
        projects = (
            Project.objects.filter(owner__isnull=True)
            .annotate(state_count=Count("states"))
            .order_by("-updated_at", "-id")
        )
        serializer = ProjectSummarySerializer(projects, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request: Request) -> Response:
        serializer = ProjectCreateOrUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        project = create_project_with_nfa(
            name=data["name"],
            description=data.get("description") or "",
            nfa_data=data.get("nfa", EMPTY_NFA),
        )
        return Response(
            ProjectDetailSerializer(project).data,
            status=status.HTTP_201_CREATED,
        )


class ProjectDetailView(APIView):
    def _get_project(self, pk: int) -> Project:
        return get_object_or_404(Project, pk=pk, owner__isnull=True)

    def get(self, request: Request, pk: int) -> Response:
        project = self._get_project(pk)
        return Response(ProjectDetailSerializer(project).data, status=status.HTTP_200_OK)

    def put(self, request: Request, pk: int) -> Response:
        project = self._get_project(pk)
        serializer = ProjectCreateOrUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        updated = update_project_with_nfa(
            project,
            name=data["name"],
            description=data.get("description") or "",
            nfa_data=data.get("nfa", EMPTY_NFA),
        )
        return Response(ProjectDetailSerializer(updated).data, status=status.HTTP_200_OK)

    def patch(self, request: Request, pk: int) -> Response:
        project = self._get_project(pk)
        serializer = ProjectPatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        update_fields: list[str] = []
        if "name" in data:
            ensure_unique_project_name(data["name"], exclude_project_id=project.pk)
            project.name = data["name"]
            update_fields.append("name")
        if "description" in data:
            project.description = data["description"] or ""
            update_fields.append("description")
        if update_fields:
            update_fields.append("updated_at")
            project.save(update_fields=update_fields)

        return Response(ProjectDetailSerializer(project).data, status=status.HTTP_200_OK)

    def delete(self, request: Request, pk: int) -> Response:
        project = self._get_project(pk)
        project.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NfaValidateView(APIView):
    def post(self, request: Request) -> Response:
        serializer = ValidateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        nfa_data = serializer.validated_data["nfa"]
        inputs = serializer.validated_data.get("inputs")
        result = validate_nfa(nfa_data, inputs=inputs)
        return Response(result.to_dict(), status=status.HTTP_200_OK)


class NfaTableView(APIView):
    def post(self, request: Request) -> Response:
        serializer = TableRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        nfa_data = serializer.validated_data["nfa"]
        validation = validate_nfa(nfa_data)
        if not validation.structurally_valid:
            structural_errors = [
                e.to_dict()
                for e in validation.errors
                if e.code not in NON_STRUCTURAL_ERROR_CODES
            ]
            raise ApiError(
                code="INVALID_NFA",
                message="The NFA is structurally invalid and cannot build a transition table.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=structural_errors,
            )

        nfa = nfa_from_dict(nfa_data)
        return Response(build_table(nfa), status=status.HTTP_200_OK)


class NfaStepSimulateView(APIView):
    def post(self, request: Request) -> Response:
        serializer = StepSimulateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        nfa_data = serializer.validated_data["nfa"]
        input_str = serializer.validated_data["input"]

        validation = validate_nfa(nfa_data, inputs=[input_str])
        if not validation.valid:
            raise ApiError(
                code="INVALID_NFA",
                message="The NFA cannot be simulated.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=[e.to_dict() for e in validation.errors],
            )

        nfa = nfa_from_dict(nfa_data)
        invalid_symbols = validate_input_string(nfa.alphabet, input_str)
        if invalid_symbols:
            raise ApiError(
                code="INVALID_INPUT",
                message=f"Input contains symbol(s) not in the alphabet: {', '.join(invalid_symbols)}.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=[
                    {
                        "code": "INVALID_INPUT_SYMBOL",
                        "message": f"Symbol '{sym}' is not in the NFA alphabet.",
                        "ref": {"symbol": sym},
                    }
                    for sym in invalid_symbols
                ],
            )

        trace = build_trace(nfa, input_str)
        return Response(trace.to_dict(), status=status.HTTP_200_OK)


class NfaBatchSimulateView(APIView):
    def post(self, request: Request) -> Response:
        serializer = BatchSimulateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        nfa_data = serializer.validated_data["nfa"]
        inputs = serializer.validated_data["inputs"]

        validation = validate_nfa(nfa_data)
        if not validation.valid:
            raise ApiError(
                code="INVALID_NFA",
                message="The NFA cannot be simulated.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=[e.to_dict() for e in validation.errors],
            )

        nfa = nfa_from_dict(nfa_data)
        return Response(run_batch(nfa, inputs), status=status.HTTP_200_OK)
