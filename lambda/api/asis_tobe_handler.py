"""As-Is / To-Be Journey narrative handler - powered by Claude Opus 4.6."""

import os
import json
from typing import Any, Dict

from aws_lambda_powertools import Logger
from shared.response_utils import (
    cors_response,
    error_response,
    parse_event_body,
    get_path_parameter,
)
from shared.table_utils import get_item, put_item, update_item, query_items
from shared.bedrock_client import BedrockClient

logger = Logger()

WORKSHOPS_TABLE = os.getenv("WORKSHOPS_TABLE", "outcome-labs-workshops")
ARTIFACTS_TABLE = os.getenv("ARTIFACTS_TABLE", "outcome-labs-artifacts")
PAIN_POINTS_TABLE = os.getenv("PAIN_POINTS_TABLE", "outcome-labs-pain-points")
KB_ID = os.getenv("KNOWLEDGE_BASE_ID")
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")

bedrock = BedrockClient()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Handle As-Is/To-Be operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"As-Is/To-Be handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_asis_tobe(event)
        elif http_method == "GET":
            return get_asis_tobe(event)
        elif http_method == "PUT":
            return update_asis_tobe(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in As-Is/To-Be handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_asis_tobe(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate As-Is and To-Be narratives from pain points."""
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

        # Gather pain points
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        if not pain_points:
            return error_response(
                400,
                "No pain points found for workshop",
                "VALIDATION_ERROR",
                ALLOWED_ORIGIN,
            )

        # Prepare context for Bedrock
        pain_points_context = json.dumps(pain_points, indent=2)

        # Query KB for best practices if available
        kb_context = ""
        if KB_ID:
            try:
                kb_results = bedrock.retrieve_from_knowledge_base(
                    kb_id=KB_ID,
                    query="user experience optimization journey mapping best practices",
                    num_results=3,
                )
                if kb_results:
                    kb_context = "\n\nIndustry Best Practices:\n"
                    for result in kb_results:
                        kb_context += f"- {result.get('content', [{}])[0].get('text', '')}\n"
            except Exception as e:
                logger.warning(f"Could not retrieve KB context: {str(e)}")

        # Prepare Bedrock prompt
        system_prompt = """You are an expert UX strategist and customer journey mapper.
Your task is to create vivid, evidence-based As-Is and To-Be user narratives for workshop participants.

Output a JSON object with:
{
  "persona_name": "name of primary persona",
  "asis_narrative": {
    "title": "descriptive title",
    "description": "2-3 paragraph narrative showing current friction, specific actions, emotions, time spent",
    "key_pain_points": ["list", "of", "specific", "pain", "points"],
    "metrics": {
      "time_to_complete": "X hours/days",
      "frustration_level": "high/medium/low",
      "error_rate": "percentage"
    },
    "evidence_chain": "how raw signals led to identified pain points"
  },
  "tobe_narrative": {
    "title": "descriptive title",
    "description": "2-3 paragraph narrative showing frictionless target experience",
    "key_improvements": ["list", "of", "improvements"],
    "metrics": {
      "time_to_complete": "X hours/days",
      "satisfaction_level": "high",
      "error_rate": "percentage"
    }
  }
}

Create narratives that are vivid, specific, and grounded in the pain point evidence."""

        user_prompt = f"""Based on these pain points from our workshop, create As-Is and To-Be narratives:

{pain_points_context}
{kb_context}

Create a compelling narrative that:
1. Names a primary persona affected by these pain points
2. Describes their current experience with specific actions, emotions, and time investments
3. Shows how pain points compound their frustration
4. Paints a vision of the target state with quantified improvements
5. References the evidence chain connecting raw signals to the target solution"""

        # Call Bedrock Opus
        narrative_text = bedrock.generate(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2048,
        )

        # Parse response
        try:
            narratives = json.loads(narrative_text)
        except json.JSONDecodeError:
            import re

            json_match = re.search(r"\{.*\}", narrative_text, re.DOTALL)
            if json_match:
                narratives = json.loads(json_match.group())
            else:
                raise ValueError("Could not parse Bedrock response")

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#asis-tobe",
            "workshop_id": workshop_id,
            "type": "asis-tobe",
            "content": narratives,
            "pain_points_analyzed": len(pain_points),
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(f"Generated As-Is/To-Be narratives for workshop {workshop_id}")
        return cors_response(200, narratives, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating As-Is/To-Be: {str(e)}")
        return error_response(
            500,
            "Error generating narratives",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_asis_tobe(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve As-Is/To-Be narratives."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
        )

        if not artifact:
            return error_response(
                404,
                "As-Is/To-Be narratives not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        return cors_response(200, artifact.get("content"), ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error retrieving As-Is/To-Be: {str(e)}")
        return error_response(
            500,
            "Error retrieving narratives",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def update_asis_tobe(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update/refine As-Is/To-Be narratives."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify artifact exists
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
        )
        if not artifact:
            return error_response(
                404,
                "As-Is/To-Be narratives not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update content
        updated = update_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
            {"content": body},
        )

        logger.info(f"Updated As-Is/To-Be narratives for workshop {workshop_id}")
        return cors_response(200, body, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating As-Is/To-Be: {str(e)}")
        return error_response(
            500,
            "Error updating narratives",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )
