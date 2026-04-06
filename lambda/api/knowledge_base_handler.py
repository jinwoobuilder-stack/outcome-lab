"""Knowledge Base integration handler."""

import os
from typing import Any, Dict

from aws_lambda_powertools import Logger
from shared.response_utils import (
    cors_response,
    error_response,
    parse_event_body,
    get_path_parameter,
)
from shared.bedrock_client import BedrockClient

logger = Logger()

KB_ID = os.getenv("KNOWLEDGE_BASE_ID")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle Knowledge Base operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Knowledge Base handler: {http_method} {path}")

        if http_method == "POST" and "/query" in path:
            return query_knowledge_base(event)
        elif http_method == "GET" and "/status" in path:
            return get_kb_status(event)
        elif http_method == "POST" and "/sync" in path:
            return sync_knowledge_base(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in Knowledge Base handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def query_knowledge_base(event: Dict[str, Any]) -> Dict[str, Any]:
    """Query the Knowledge Base with context."""
    try:
        if not KB_ID:
            return error_response(
                503,
                "Knowledge Base not configured",
                "KB_NOT_CONFIGURED",
                ALLOWED_ORIGIN,
            )

        body = parse_event_body(event)
        query = body.get("query")
        num_results = body.get("num_results", 5)

        if not query:
            return error_response(
                400,
                "Missing query parameter",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        # Query Knowledge Base
        result = bedrock.query_knowledge_base(
            kb_id=KB_ID,
            query=query,
            num_results=num_results,
        )

        logger.info(f"KB query executed, returned {len(result.get('sources', []))} sources")
        return cors_response(200, result, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error querying Knowledge Base: {str(e)}")
        return error_response(
            500,
            "Error querying Knowledge Base",
            "QUERY_ERROR",
            ALLOWED_ORIGIN,
        )


def get_kb_status(event: Dict[str, Any]) -> Dict[str, Any]:
    """Check Knowledge Base availability."""
    try:
        if not KB_ID:
            return cors_response(
                200,
                {
                    "available": False,
                    "message": "Knowledge Base not configured",
                },
                ALLOWED_ORIGIN,
            )

        # Try a simple query to check status
        try:
            bedrock.retrieve_from_knowledge_base(
                kb_id=KB_ID,
                query="test",
                num_results=1,
            )
            status = "ready"
        except Exception:
            status = "unavailable"

        return cors_response(
            200,
            {
                "available": status == "ready",
                "kb_id": KB_ID,
                "status": status,
            },
            ALLOWED_ORIGIN,
        )

    except Exception as e:
        logger.exception(f"Error checking KB status: {str(e)}")
        return error_response(
            500,
            "Error checking Knowledge Base status",
            "STATUS_ERROR",
            ALLOWED_ORIGIN,
        )


def sync_knowledge_base(event: Dict[str, Any]) -> Dict[str, Any]:
    """Trigger Knowledge Base data source sync."""
    try:
        if not KB_ID:
            return error_response(
                503,
                "Knowledge Base not configured",
                "KB_NOT_CONFIGURED",
                ALLOWED_ORIGIN,
            )

        # Note: Actual sync would be triggered via AWS SDK
        # This is a placeholder for the sync trigger
        body = parse_event_body(event)
        data_source_id = body.get("data_source_id")

        if not data_source_id:
            return error_response(
                400,
                "Missing data_source_id parameter",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        # In production, this would call bedrock agent to start sync
        logger.info(f"KB sync initiated for data source: {data_source_id}")

        return cors_response(
            200,
            {
                "status": "sync_initiated",
                "data_source_id": data_source_id,
                "kb_id": KB_ID,
            },
            ALLOWED_ORIGIN,
        )

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error syncing Knowledge Base: {str(e)}")
        return error_response(
            500,
            "Error syncing Knowledge Base",
            "SYNC_ERROR",
            ALLOWED_ORIGIN,
        )
