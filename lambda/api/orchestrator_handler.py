"""Pipeline orchestrator handler for sequential agent execution."""

import os
import json
from typing import Any, Dict

import boto3
from aws_lambda_powertools import Logger

from shared.response_utils import (
    cors_response,
    error_response,
    parse_event_body,
    get_path_parameter,
)
from shared.table_utils import get_item, update_item

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
STATE_MACHINE_ARN = os.getenv("STATE_MACHINE_ARN")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

stepfunctions = boto3.client("stepfunctions")


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle pipeline orchestration."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Orchestrator handler: {http_method} {path}")

        if http_method == "POST" and "/start" in path:
            return start_pipeline(event)
        elif http_method == "GET" and "/status" in path:
            return get_pipeline_status(event)
        elif http_method == "POST" and "/stop" in path:
            return stop_pipeline(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in orchestrator handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def start_pipeline(event: Dict[str, Any]) -> Dict[str, Any]:
    """Start the full outcome pipeline via Step Functions."""
    try:
        if not STATE_MACHINE_ARN:
            return error_response(
                503,
                "State Machine not configured",
                "STATE_MACHINE_NOT_CONFIGURED",
                ALLOWED_ORIGIN,
            )

        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify workshop exists
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Check if pipeline already running
        if workshop.get("pipeline_execution_id"):
            return error_response(
                409,
                "Pipeline already running for this workshop",
                "PIPELINE_RUNNING",
                ALLOWED_ORIGIN,
            )

        # Prepare pipeline input
        pipeline_input = {
            "workshop_id": workshop_id,
            "skip_agents": body.get("skip_agents", []),
            "parallel_execution": body.get("parallel_execution", True),
            "kb_enabled": body.get("kb_enabled", True),
        }

        # Start Step Functions execution
        response = stepfunctions.start_execution(
            stateMachineArn=STATE_MACHINE_ARN,
            name=f"{workshop_id}-{__import__('time').time()}",
            input=json.dumps(pipeline_input),
        )

        execution_id = response["executionArn"]

        # Update workshop with execution ID
        update_item(
            WORKSHOPS_TABLE,
            {"id": workshop_id},
            {
                "pipeline_execution_id": execution_id,
                "pipeline_status": "running",
                "pipeline_started_at": __import__("datetime").datetime.utcnow().isoformat(),
            },
        )

        logger.info(f"Started pipeline for workshop {workshop_id}: {execution_id}")

        return cors_response(
            200,
            {
                "status": "started",
                "workshop_id": workshop_id,
                "execution_id": execution_id,
                "state_machine_arn": STATE_MACHINE_ARN,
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
        logger.exception(f"Error starting pipeline: {str(e)}")
        return error_response(
            500,
            "Error starting pipeline",
            "EXECUTION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_pipeline_status(event: Dict[str, Any]) -> Dict[str, Any]:
    """Get pipeline execution status."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Get workshop
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        execution_id = workshop.get("pipeline_execution_id")
        if not execution_id:
            return error_response(
                404,
                "Pipeline not started for this workshop",
                "PIPELINE_NOT_STARTED",
                ALLOWED_ORIGIN,
            )

        # Get execution status
        response = stepfunctions.describe_execution(executionArn=execution_id)

        return cors_response(
            200,
            {
                "workshop_id": workshop_id,
                "execution_id": execution_id,
                "status": response["status"],
                "started_at": response["startDate"].isoformat() if "startDate" in response else None,
                "stopped_at": response.get("stopDate", "").isoformat() if "stopDate" in response else None,
                "input": json.loads(response.get("input", "{}")),
                "output": json.loads(response.get("output", "{}")) if response.get("status") == "SUCCEEDED" else None,
                "cause": response.get("cause") if response.get("status") == "FAILED" else None,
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
        logger.exception(f"Error getting pipeline status: {str(e)}")
        return error_response(
            500,
            "Error getting pipeline status",
            "STATUS_ERROR",
            ALLOWED_ORIGIN,
        )


def stop_pipeline(event: Dict[str, Any]) -> Dict[str, Any]:
    """Stop pipeline execution."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Get workshop
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        execution_id = workshop.get("pipeline_execution_id")
        if not execution_id:
            return error_response(
                404,
                "Pipeline not started for this workshop",
                "PIPELINE_NOT_STARTED",
                ALLOWED_ORIGIN,
            )

        # Stop execution
        response = stepfunctions.stop_execution(executionArn=execution_id)

        # Update workshop status
        update_item(
            WORKSHOPS_TABLE,
            {"id": workshop_id},
            {"pipeline_status": "stopped"},
        )

        logger.info(f"Stopped pipeline for workshop {workshop_id}")

        return cors_response(
            200,
            {
                "status": "stopped",
                "workshop_id": workshop_id,
                "execution_id": execution_id,
                "stop_date": response["stopDate"].isoformat(),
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
        logger.exception(f"Error stopping pipeline: {str(e)}")
        return error_response(
            500,
            "Error stopping pipeline",
            "STOP_ERROR",
            ALLOWED_ORIGIN,
        )
