"""PRD generation handler - powered by Claude Opus 4.6."""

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
    """Handle PRD operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"PRD handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_prd(event)
        elif http_method == "GET":
            return get_prd(event)
        elif http_method == "PUT":
            return update_prd(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in PRD handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_prd(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate PRD from pain points, personas, and As-Is/To-Be narratives."""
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

        # Gather all context
        pain_points = query_items(
            PAIN_POINTS_TABLE,
            "workshop_id = :workshop_id",
            {":workshop_id": workshop_id},
        )

        personas_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#personas"},
        )
        personas = personas_artifact.get("content", {}).get("personas", []) if personas_artifact else []

        asis_tobe_artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#asis-tobe"},
        )
        asis_tobe = asis_tobe_artifact.get("content", {}) if asis_tobe_artifact else {}

        # Query KB for technical best practices if available
        kb_context = ""
        if KB_ID:
            try:
                kb_results = bedrock.retrieve_from_knowledge_base(
                    kb_id=KB_ID,
                    query="product requirements specifications technical architecture",
                    num_results=3,
                )
                if kb_results:
                    kb_context = "\n\nTechnical Best Practices:\n"
                    for result in kb_results:
                        kb_context += f"- {result.get('content', [{}])[0].get('text', '')}\n"
            except Exception as e:
                logger.warning(f"Could not retrieve KB context: {str(e)}")

        # Prepare Bedrock prompt
        system_prompt = """You are an expert product manager and requirements strategist.
Your task is to draft complete, evidence-based Product Requirements Documents.

Output a JSON object with:
{
  "product_name": "name",
  "problem_statement": "1-2 sentence concise problem",
  "problem_narrative": "detailed narrative with evidence citations",
  "target_outcome": "what success looks like",
  "success_metrics": [
    {
      "name": "metric name",
      "baseline": "current value",
      "target": "target value",
      "how_measured": "measurement approach"
    }
  ],
  "must_have_requirements": [
    {
      "id": "REQ-001",
      "name": "requirement name",
      "description": "detailed description",
      "rationale": "why this matters",
      "acceptance_criteria": ["criterion1", "criterion2"]
    }
  ],
  "nice_to_have_requirements": [
    {
      "id": "NICE-001",
      "name": "requirement name",
      "description": "description"
    }
  ],
  "out_of_scope": ["item1", "item2"],
  "technical_considerations": ["consideration1", "consideration2"],
  "timeline": "rough timeline estimate"
}

Ground every requirement in evidence from pain points and personas."""

        user_prompt = f"""Based on workshop analysis, create a comprehensive PRD:

Workshop: {workshop.get('name')} ({workshop.get('company')})
Industry: {workshop.get('industry')}

Pain Points:
{json.dumps(pain_points, indent=2)}

Personas:
{json.dumps(personas, indent=2)}

User Journey:
{json.dumps(asis_tobe, indent=2)}
{kb_context}

Create a PRD that:
1. Opens with a clear problem statement grounded in pain point evidence
2. Articulates target outcome and success metrics (quantified)
3. Lists must-have requirements addressing the top pain points
4. Includes nice-to-have features for added value
5. Defines scope boundaries
6. Addresses technical and operational considerations
7. Provides rough timeline

Each requirement should reference which persona(s) it serves and which pain point(s) it addresses."""

        # Call Bedrock Opus
        prd_text = bedrock.generate(
            model="opus",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=3000,
        )

        # Parse response
        try:
            prd = json.loads(prd_text)
        except json.JSONDecodeError:
            import re

            json_match = re.search(r"\{.*\}", prd_text, re.DOTALL)
            if json_match:
                prd = json.loads(json_match.group())
            else:
                raise ValueError("Could not parse Bedrock response")

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#prd",
            "workshop_id": workshop_id,
            "type": "prd",
            "content": prd,
            "requirements_count": len(prd.get("must_have_requirements", [])),
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(
            f"Generated PRD for workshop {workshop_id} with {len(prd.get('must_have_requirements', []))} requirements"
        )
        return cors_response(200, prd, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating PRD: {str(e)}")
        return error_response(
            500,
            "Error generating PRD",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_prd(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve PRD."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prd"},
        )

        if not artifact:
            return error_response(
                404,
                "PRD not found",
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
        logger.exception(f"Error retrieving PRD: {str(e)}")
        return error_response(
            500,
            "Error retrieving PRD",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def update_prd(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update PRD content."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify artifact exists
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prd"},
        )
        if not artifact:
            return error_response(
                404,
                "PRD not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update content
        updated = update_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#prd"},
            {"content": body},
        )

        logger.info(f"Updated PRD for workshop {workshop_id}")
        return cors_response(200, body, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating PRD: {str(e)}")
        return error_response(
            500,
            "Error updating PRD",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )
