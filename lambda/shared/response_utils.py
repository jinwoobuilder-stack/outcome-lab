"""Shared response utilities for Lambda handlers."""

import json
import os
from typing import Any, Dict, Optional
from aws_lambda_powertools import Logger

logger = Logger()


def cors_response(
    status_code: int,
    body: Any,
    allowed_origin: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Create a response with CORS headers.

    Args:
        status_code: HTTP status code
        body: Response body (dict, list, or string)
        allowed_origin: Allowed origin for CORS (defaults to env var)

    Returns:
        Lambda response dict with CORS headers
    """
    if allowed_origin is None:
        allowed_origin = os.getenv("ALLOWED_ORIGIN", "*")

    if isinstance(body, str):
        body_str = body
    else:
        body_str = json.dumps(body)

    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": allowed_origin,
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
        "body": body_str,
    }


def error_response(
    status_code: int,
    message: str,
    error_code: Optional[str] = None,
    allowed_origin: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Create an error response with CORS headers.

    Args:
        status_code: HTTP status code
        message: Error message
        error_code: Optional error code
        allowed_origin: Allowed origin for CORS

    Returns:
        Lambda error response dict
    """
    error_body = {"error": message}
    if error_code:
        error_body["code"] = error_code

    return cors_response(status_code, error_body, allowed_origin)


def parse_event_body(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Parse event body from Lambda proxy event.

    Args:
        event: Lambda event dict

    Returns:
        Parsed body as dict

    Raises:
        ValueError: If body is not valid JSON
    """
    try:
        body = event.get("body", "{}")
        if isinstance(body, str):
            return json.loads(body) if body else {}
        return body
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON body: {str(e)}")
        raise ValueError("Invalid request body: must be valid JSON")


def get_path_parameter(event: Dict[str, Any], param_name: str) -> str:
    """
    Extract path parameter from Lambda event.

    Args:
        event: Lambda event dict
        param_name: Name of path parameter

    Returns:
        Parameter value

    Raises:
        ValueError: If parameter not found
    """
    params = event.get("pathParameters", {}) or {}
    value = params.get(param_name)

    if not value:
        raise ValueError(f"Missing path parameter: {param_name}")

    return value


def get_query_parameter(
    event: Dict[str, Any],
    param_name: str,
    default: Optional[str] = None,
) -> Optional[str]:
    """
    Extract query string parameter from Lambda event.

    Args:
        event: Lambda event dict
        param_name: Name of query parameter
        default: Default value if not found

    Returns:
        Parameter value or default
    """
    params = event.get("queryStringParameters", {}) or {}
    return params.get(param_name, default)
