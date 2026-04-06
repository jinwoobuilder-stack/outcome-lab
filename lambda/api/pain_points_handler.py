"""Pain points management and analysis handler."""

import os
import uuid
import json
from typing import Any, Dict, List

from aws_lambda_powertools import Logger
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
    query_items,
    scan_items,
)
from shared.bedrock_client import BedrockClient

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
PAIN_POINTS_TABLE = os.getenv("PAIN_POINTS_TABLE", "outcome-labs-pain-points")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle pain points operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Pain points handler: {http_method} {path}")

        if http_method == "POST" and "/analyze" in path:
            return analyze_pain_points(event)
        elif http_method == "POST":
            return add_pain_point(event)
        elif http_method == "GET":
            return list_pain_points(event)
        elif http_method == "PUT":
            return update_pain_point(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in pain points handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def add_pain_point(event: Dict[str, Any]) -> Dict[str, Any]:
    """Add pain point to workshop."""
    try:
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

        # Validate required fields
        if not body.get("description"):
            return error_response(
                400,
                "Missing required field: description",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        pain_point = {
            "id": str(uuid.uuid4()),
            "workshop_id": workshop_id,
            "description": body["description"],
            "source": body.get("source", "manual"),  # manual or auto-mined
            "severity": body.get("severity", "medium"),  # low, medium, high
            "frequency": body.get("frequency", 1),
            "evidence": body.get("evidence", []),
            "theme": body.get("theme"),
        }

        put_item(PAIN_POINTS_TABLE, pain_point)

        logger.info(f"Added pain point {pain_point['id']} to workshop {workshop_id}")
        return cors_response(201, pain_point, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error adding pain point: {str(e)}")
        return error_response(
            500,
            "Error adding pain point",
            "CREATE_ERROR",
            ALLOWED_ORIGIN,
        )


def list_pain_points(event: Dict[str, Any]) -> Dict[str, Any]:
    """List pain points for a workshop."""
    try:
        workshop_id = get_path_parameter(event, "id")

        # Verify workshop exists
        workshop = get_item(WORKSHOPS_TABLE, {"id": workshop_id})
        if not workshop:
            return error_response(
                404,
                "Workshop not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        return cors_response(200, {"pain_points": pain_points}, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error listing pain points: {str(e)}")
        return error_response(
            500,
            "Error listing pain points",
            "LIST_ERROR",
            ALLOWED_ORIGIN,
        )


def update_pain_point(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update pain point."""
    try:
        workshop_id = get_path_parameter(event, "id")
        pp_id = get_path_parameter(event, "ppId")
        body = parse_event_body(event)

        # Verify pain point exists
        pain_point = get_item(PAIN_POINTS_TABLE, {"id": pp_id})
        if not pain_point or pain_point.get("workshop_id") != workshop_id:
            return error_response(
                404,
                "Pain point not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update allowed fields
        allowed_updates = [
            "description",
            "severity",
            "frequency",
            "evidence",
            "theme",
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
            PAIN_POINTS_TABLE,
            {"id": pp_id},
            updates,
        )

        logger.info(f"Updated pain point: {pp_id}")
        return cors_response(200, updated, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating pain point: {str(e)}")
        return error_response(
            500,
            "Error updating pain point",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )


def analyze_pain_points(event: Dict[str, Any]) -> Dict[str, Any]:
    """Analyze pain points using Bedrock - cluster, prioritize, extract sentiment."""
    try:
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

        # Get raw VoC data to analyze
        raw_voc = body.get("voc_data", [])
        if not raw_voc:
            return error_response(
                400,
                "Missing voc_data for analysis",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        # Prepare Bedrock prompt
        system_prompt = """You are an expert business analyst specialized in Voice of Customer analysis.
Your task is to analyze raw customer feedback and extract structured insights.

Output your analysis as a JSON object with the following structure:
{
  "themes": [
    {
      "name": "theme name",
      "description": "brief description",
      "pain_points": [
        {
          "description": "specific pain point",
          "severity": "high|medium|low",
          "frequency": number,
          "sentiment": "negative|neutral|positive"
        }
      ]
    }
  ],
  "summary": "executive summary of findings"
}

Be precise and extract only what is explicitly stated in the data."""

        user_prompt = f"""Analyze the following customer feedback and extract themes, pain points, and sentiment:

{json.dumps(raw_voc, indent=2)}

Provide structured analysis as JSON."""

        # Call Bedrock
        analysis_text = bedrock.generate(
            model="sonnet",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2048,
        )

        # Parse analysis
        try:
            analysis = json.loads(analysis_text)
        except json.JSONDecodeError:
            # Try to extract JSON from response
            import re

            json_match = re.search(r"\{.*\}", analysis_text, re.DOTALL)
            if json_match:
                analysis = json.loads(json_match.group())
            else:
                raise ValueError("Could not parse Bedrock response as JSON")

        # Store analysis results and create pain points
        created_pain_points = []
        for theme in analysis.get("themes", []):
            for pp in theme.get("pain_points", []):
                pain_point = {
                    "id": str(uuid.uuid4()),
                    "workshop_id": workshop_id,
                    "description": pp["description"],
                    "source": "auto-mined",
                    "severity": pp.get("severity", "medium"),
                    "frequency": pp.get("frequency", 1),
                    "theme": theme["name"],
                    "sentiment": pp.get("sentiment", "neutral"),
                    "evidence": raw_voc,
                }
                put_item(PAIN_POINTS_TABLE, pain_point)
                created_pain_points.append(pain_point)

        logger.info(
            f"Analyzed {len(raw_voc)} VoC items, created {len(created_pain_points)} pain points"
        )

        return cors_response(
            200,
            {
                "analysis": analysis,
                "pain_points": created_pain_points,
                "count": len(created_pain_points),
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
        logger.exception(f"Error analyzing pain points: {str(e)}")
        return error_response(
            500,
            "Error analyzing pain points",
            "ANALYSIS_ERROR",
            ALLOWED_ORIGIN,
        )
