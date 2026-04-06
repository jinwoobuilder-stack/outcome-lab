"""Workshop CRUD handler."""

import os
import uuid
from typing import Any, Dict

from aws_lambda_powertools import Logger
from aws_lambda_powertools.utilities.validation import validate

from shared.response_utils import (
    cors_response,
    error_response,
    parse_event_body,
    get_path_parameter,
)
from shared.table_utils import (
    get_item,
    put_item,
    update_item,
    delete_item,
    query_items,
    scan_items,
)

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle workshop CRUD operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Workshop handler: {http_method} {path}")

        if http_method == "POST" and path == "/workshops":
            return create_workshop(event)
        elif http_method == "GET" and path == "/workshops":
            return list_workshops(event)
        elif http_method == "GET" and "/workshops/" in path:
            return get_workshop(event)
        elif http_method == "PUT" and "/workshops/" in path:
            return update_workshop(event)
        elif http_method == "DELETE" and "/workshops/" in path:
            return delete_workshop(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in workshop handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def create_workshop(event: Dict[str, Any]) -> Dict[str, Any]:
    """Create new workshop session."""
    try:
        body = parse_event_body(event)

        # Validate required fields
        required = ["name", "industry", "company", "facilitator"]
        for field in required:
            if not body.get(field):
                return error_response(
                    400,
                    f"Missing required field: {field}",
                    "VALIDATION_ERROR",
                    ALLOWED_ORIGIN,
                )

        workshop = {
            "id": str(uuid.uuid4()),
            "name": body["name"],
            "industry": body["industry"],
            "company": body["company"],
            "facilitator": body["facilitator"],
            "participants": body.get("participants", []),
            "pain_points": body.get("pain_points", []),
            "status": body.get("status", "draft"),
        }

        put_item(WORKSHOPS_TABLE, workshop)

        logger.info(f"Created workshop: {workshop['id']}")
        return cors_response(201, workshop, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error creating workshop: {str(e)}")
        return error_response(
            500,
            "Error creating workshop",
            "CREATE_ERROR",
            ALLOWED_ORIGIN,
        )


def list_workshops(event: Dict[str, Any]) -> Dict[str, Any]:
    """List all workshops."""
    try:
        status = event.get("queryStringParameters", {}).get("status")

        if status:
            items = query_items(
                WORKSHOPS_TABLE,
                "workshop_status = :status",
                {":status": status},
                index_name="status-index",
            )
        else:
            items = scan_items(WORKSHOPS_TABLE)

        return cors_response(200, {"workshops": items}, ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error listing workshops: {str(e)}")
        return error_response(
            500,
            "Error listing workshops",
            "LIST_ERROR",
            ALLOWED_ORIGIN,
        )


def get_workshop(event: Dict[str, Any]) -> Dict[str, Any]:
    """Get workshop detail."""
    try:
        workshop_id = get_path_parameter(event, "id")

        item = get_item(WORKSHOPS_TABLE, {"id": workshop_id})

        if not item:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        return cors_response(200, item, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error getting workshop: {str(e)}")
        return error_response(
            500,
            "Error getting workshop",
            "GET_ERROR",
            ALLOWED_ORIGIN,
        )


def update_workshop(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update workshop."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Check if workshop exists
        existing = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not existing:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update allowed fields
        allowed_updates = [
            "name",
            "industry",
            "company",
            "facilitator",
            "participants",
            "pain_points",
            "status",
        ]
        updates = {k: v for k, v in body.items() if k in allowed_updates}

        if not updates:
            return error_response(
                400,
                "No valid fields to update",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        updated = update_item(
            WORKSHOPS_TABLE,
            {"id": workshop_id},
            updates,
        )

        logger.info(f"Updated workshop: {workshop_id}")
        return cors_response(200, updated, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating workshop: {str(e)}")
        return error_response(
            500,
            "Error updating workshop",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )


def delete_workshop(event: Dict[str, Any]) -> Dict[str, Any]:
    """Delete workshop."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Check if workshop exists
        existing = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not existing:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        delete_item(WORKSHOPS_TABLE, {"id": workshop_id})

        logger.info(f"Deleted workshop: {workshop_id}")
        return cors_response(200, {"deleted": True}, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error deleting workshop: {str(e)}")
        return error_response(
            500,
            "Error deleting workshop",
            "DELETE_ERROR",
            ALLOWED_ORIGIN,
        )
