"""Uniform JSON error formatting per Section 12.8 of the documentation."""

from __future__ import annotations

import logging
from typing import Any

from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class ApiError(APIException):
    """Structured API exception matching Section 12.8 error shape."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        self.error_code = code
        self.error_message = message
        self.status_code = status_code
        self.details = details or []
        super().__init__(detail=message)


def error_response(
    code: str,
    message: str,
    status_code: int,
    details: list[dict[str, Any]] | None = None,
) -> Response:
    """Construct a standard error Response."""
    payload: dict[str, Any] = {
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
        }
    }
    return Response(payload, status=status_code)


def _flatten_drf_errors(data: Any, prefix: str = "") -> list[dict[str, Any]]:
    details: list[dict[str, Any]] = []
    if isinstance(data, dict):
        for key, val in data.items():
            field_path = f"{prefix}.{key}" if prefix else str(key)
            details.extend(_flatten_drf_errors(val, field_path))
    elif isinstance(data, list):
        for item in data:
            if isinstance(item, (dict, list)):
                details.extend(_flatten_drf_errors(item, prefix))
            else:
                details.append(
                    {
                        "code": "VALIDATION_ERROR",
                        "message": f"{prefix}: {item}" if prefix else str(item),
                    }
                )
    elif data is not None:
        details.append(
            {
                "code": "VALIDATION_ERROR",
                "message": f"{prefix}: {data}" if prefix else str(data),
            }
        )
    return details


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Response:
    if isinstance(exc, ApiError):
        return error_response(
            code=exc.error_code,
            message=exc.error_message,
            status_code=exc.status_code,
            details=exc.details,
        )

    if isinstance(exc, Http404):
        return error_response(
            code="NOT_FOUND",
            message="The requested resource was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(exc, ValidationError):
            details = _flatten_drf_errors(response.data)
            return error_response(
                code="INVALID_REQUEST",
                message="The request payload is invalid.",
                status_code=response.status_code,
                details=details,
            )
        detail_msg = (
            response.data.get("detail")
            if isinstance(response.data, dict) and "detail" in response.data
            else "Request failed."
        )
        return error_response(
            code="REQUEST_ERROR",
            message=str(detail_msg),
            status_code=response.status_code,
        )

    logger.exception("Unhandled server exception", exc_info=exc)
    return error_response(
        code="INTERNAL_SERVER_ERROR",
        message="An unexpected server error occurred.",
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
