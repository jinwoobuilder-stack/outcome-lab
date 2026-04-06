"""Research dossier generation handler - powered by Claude Sonnet 4.6."""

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
    """Handle research operations."""
    try:
        http_method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        logger.info(f"Research handler: {http_method} {path}")

        if http_method == "POST" and "/generate" in path:
            return generate_research(event)
        elif http_method == "GET":
            return get_research(event)
        elif http_method == "PUT":
            return update_research(event)
        else:
            return error_response(404, "Not found", "NOT_FOUND", ALLOWED_ORIGIN)

    except Exception as e:
        logger.exception(f"Error in research handler: {str(e)}")
        return error_response(
            500,
            "Internal server error",
            "INTERNAL_ERROR",
            ALLOWED_ORIGIN,
        )


def generate_research(event: Dict[str, Any]) -> Dict[str, Any]:
    """Generate research dossier from workshop context."""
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

        # Gather context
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

        # Get research inputs
        competitive_data = body.get("competitive_data", [])
        behavioral_studies = body.get("behavioral_studies", [])
        internal_data = body.get("internal_data", [])

        # Query KB for industry-specific research
        kb_context = ""
        if KB_ID:
            try:
                kb_results = bedrock.retrieve_from_knowledge_base(
                    kb_id=KB_ID,
                    query=f"market research competitive analysis industry best practices {workshop.get('industry')}",
                    num_results=5,
                )
                if kb_results:
                    kb_context = "\n\nIndustry Research References:\n"
                    for result in kb_results:
                        kb_context += f"- {result.get('content', [{}])[0].get('text', '')}\n"
            except Exception as e:
                logger.warning(f"Could not retrieve KB context: {str(e)}")

        # Prepare Bedrock prompt
        system_prompt = """You are a research synthesis expert specializing in market and behavioral analysis.
Your task is to compile comprehensive research dossiers grounded in data and best practices.

Output a JSON object with:
{
  "executive_summary": "1-2 paragraph overview of research findings",
  "competitive_analysis": {
    "description": "market landscape overview",
    "key_competitors": [
      {
        "name": "competitor name",
        "strengths": ["strength1", "strength2"],
        "weaknesses": ["weakness1", "weakness2"],
        "opportunity": "opportunity gap vs this research"
      }
    ],
    "market_positioning": "recommended positioning relative to competitors"
  },
  "behavioral_insights": {
    "description": "user behavior patterns",
    "key_findings": ["finding1", "finding2"],
    "recommendations": ["recommendation1", "recommendation2"]
  },
  "internal_capabilities": {
    "description": "current organizational capabilities",
    "strengths": ["strength1", "strength2"],
    "gaps": ["gap1", "gap2"]
  },
  "user_study_recommendations": [
    {
      "study_type": "type of study",
      "objectives": ["objective1", "objective2"],
      "sample_size": "suggested size",
      "timeline": "estimated duration",
      "expected_insights": "what we'll learn"
    }
  ]
}

Ground all analysis in data and industry best practices."""

        user_prompt = f"""Compile a comprehensive research dossier for: {workshop.get('name')}
Company: {workshop.get('company')}
Industry: {workshop.get('industry')}

Pain Points Identified:
{json.dumps(pain_points, indent=2)}

User Personas:
{json.dumps(personas, indent=2)}

Competitive Data:
{json.dumps(competitive_data, indent=2) if competitive_data else "No competitive data provided"}

Behavioral Studies:
{json.dumps(behavioral_studies, indent=2) if behavioral_studies else "No behavioral data provided"}

Internal Capabilities:
{json.dumps(internal_data, indent=2) if internal_data else "No internal data provided"}
{kb_context}

Create a research dossier that:
1. Synthesizes competitive landscape relative to pain points
2. Analyzes behavioral patterns in user research
3. Assesses current organizational capabilities
4. Recommends targeted user studies to validate assumptions
5. Identifies market positioning opportunities

Use concise, actionable language suitable for executive workshops."""

        # Call Bedrock Sonnet
        research_text = bedrock.generate(
            model="sonnet",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=2500,
        )

        # Parse response
        try:
            research = json.loads(research_text)
        except json.JSONDecodeError:
            import re

            json_match = re.search(r"\{.*\}", research_text, re.DOTALL)
            if json_match:
                research = json.loads(json_match.group())
            else:
                raise ValueError("Could not parse Bedrock response")

        # Store in artifacts table
        artifact = {
            "id": f"{workshop_id}#research",
            "workshop_id": workshop_id,
            "type": "research",
            "content": research,
        }

        put_item(ARTIFACTS_TABLE, artifact)

        logger.info(f"Generated research dossier for workshop {workshop_id}")
        return cors_response(200, research, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error generating research: {str(e)}")
        return error_response(
            500,
            "Error generating research dossier",
            "GENERATION_ERROR",
            ALLOWED_ORIGIN,
        )


def get_research(event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve research dossier."""
    try:
        workshop_id = get_path_parameter(event, "id")

        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#research"},
        )

        if not artifact:
            return error_response(
                404,
                "Research dossier not found",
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
        logger.exception(f"Error retrieving research: {str(e)}")
        return error_response(
            500,
            "Error retrieving research",
            "RETRIEVAL_ERROR",
            ALLOWED_ORIGIN,
        )


def update_research(event: Dict[str, Any]) -> Dict[str, Any]:
    """Update research dossier."""
    try:
        workshop_id = get_path_parameter(event, "id")
        body = parse_event_body(event)

        # Verify artifact exists
        artifact = get_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#research"},
        )
        if not artifact:
            return error_response(
                404,
                "Research dossier not found",
                "NOT_FOUND",
                ALLOWED_ORIGIN,
            )

        # Update content
        updated = update_item(
            ARTIFACTS_TABLE,
            {"id": f"{workshop_id}#research"},
            {"content": body},
        )

        logger.info(f"Updated research dossier for workshop {workshop_id}")
        return cors_response(200, body, ALLOWED_ORIGIN)

    except ValueError as e:
        return error_response(
            400,
            str(e),
            "VALIDATION_ERROR",
            ALLOWED_ORIGIN,
        )
    except Exception as e:
        logger.exception(f"Error updating research: {str(e)}")
        return error_response(
            500,
            "Error updating research",
            "UPDATE_ERROR",
            ALLOWED_ORIGIN,
        )
