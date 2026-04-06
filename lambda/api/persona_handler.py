"""Persona generation handler - powered by Claude Sonnet 4.6."""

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
    """Handle persona operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Persona handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_personas(event)
        elif http_method == "GET":
            return list_personas(event)
        elif http_method == "PUT":
            return update_persona(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in persona handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_personas(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate personas from pain points and VoC data."""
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

        # Get VoC data if provided
        voc_data = body.get("voc_data", [])
        pain_points_context = json.dumps(pain_points, indent=2)
        voc_context = json.dumps(voc_data, indent=2) if voc_data else ""

        # Query KB for behavioral archetypes if available
        kb_context = ""
        if KB_ID:
            try:
                kb_results = bedrock.retrieve_from_knowledge_base(
                    kb_id=KB_ID,
                    query="user persona behavioral archetypes customer segments",
                    num_results=3,
                )
                if kb_results:
                    kb_context = "\n\nBehavioral Archetypes Reference:\n"
                    for result in kb_results:
                        kb_context += f"- {result.get('content', [{}])[0].get('text', '')}\n"
            except Exception as e:
                logger.warning(f"Could not retrieve KB context: {str(e)}")

        # Prepare Bedrock prompt
        system_prompt = """You are an expert user researcher and persona architect.
Your task is to synthesize behavioral archetypes from pain point signals and VoC data.

Output a JSON object with:
{
  "personas": [
    {
      "name": "persona name",
      "role_title": "job title",
      "age_range": "X-Y years",
      "weight_percentage": number,
      "behavioral_traits": ["trait1", "trait2", "trait3"],
      "goals": ["goal1", "goal2"],
      "frustrations": ["frustration1", "frustration2"],
      "preferred_channels": ["channel1", "channel2"],
      "quote": "representative quote showing their perspective"
    }
  ]
}

Generate 3-4 personas that collectively account for 100% of user segments.
Each persona should be grounded in observed pain points and behavioral signals."""

        user_prompt = f"""Based on pain points and customer signals, create 3-4 detailed personas:

Pain Points:
{pain_points_context}

{f"Customer Voice Data:{voc_context}" if voc_context else ""}
{kb_context}

For each persona:
1. Assign a realistic name and role title
2. Estimate age range and weight (% of user base)
3. List behavioral traits synthesized from pain points
4. Define their primary goals
5. Articulate frustrations grounded in evidence
6. Identify preferred communication channels
7. Provide a representative quote"""

        # Call Bedrock Sonnet
        personas_text = bedrock.generate(
            model="sonnet",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2048,
        )

        # Parse response
        try:
            result = json.loads(personas_text)
            personas = result.get("personas", [])
        except json.JSONDecodeError:
            import re

            json_match = re.search(r"\{.*\}", personas_text, re.DOTALL)
            if json_match:
                result = json.loads(json_match.group())
                personas = result.get("personas", [])
            else:
                raise ValueError("Could not parse Bedrock response")

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#personas",
            "workshop_id": workshop_id,
            "type": "personas",
            "content": {"personas": personas},
            "count": len(personas),
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(f"Generated {len(personas)} personas for workshop {workshop_id}")
        return cors_response(200, {"personas": personas}, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating personas: {str(e)}")
        return error_response(
            500,
            "Error generating personas",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def list_personas(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve personas."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#personas"},
        )

        if not artifact:
            return error_response(
                404,
                "Personas not found",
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
        logger.exception(f"Error retrieving personas: {str(e)}")
        return error_response(
            500,
            "Error retrieving personas",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def update_persona(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update persona details."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify artifact exists
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#personas"},
        )
        if not artifact:
            return error_response(
                404,
                "Personas not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update content
        updated_content = artifact.get("content", {})
        updated_content.update(body)

        updated = update_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#personas"},
            {"content": updated_content},
        )

        logger.info(f"Updated personas for workshop {workshop_id}")
        return cors_response(200, updated_content, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating personas: {str(e)}")
        return error_response(
            500,
            "Error updating personas",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )
